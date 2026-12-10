#requires -Version 7.2
param(
  [Parameter(Mandatory=$true)][string]$Standalone,
  [Parameter(Mandatory=$true)][string]$AppCompat,
  [Parameter(Mandatory=$true)][string]$Replay,
  [Parameter(Mandatory=$true)][string]$Output
)
$ErrorActionPreference='Stop'
if (Test-Path -LiteralPath $Output) { throw 'Output already exists; preserve prior evidence.' }
function Canonical($Value) {
  if ($null -eq $Value) { return 'null' }
  if ($Value -is [System.Collections.IDictionary]) {
    [string[]]$keys=@($Value.Keys)
    [Array]::Sort($keys,[StringComparer]::Ordinal)
    $parts=foreach($key in $keys) { (ConvertTo-Json -InputObject $key -Compress)+':'+(Canonical $Value[$key]) }
    return '{'+($parts -join ',')+'}'
  }
  if ($Value -is [System.Collections.IList]) {
    $parts=foreach($item in $Value) { Canonical $item }
    return '['+($parts -join ',')+']'
  }
  return ConvertTo-Json -InputObject $Value -Compress
}
function JsonHash([string]$Path) {
  if ($Path.EndsWith('.jsonl')) {
    $objects=@(Get-Content -LiteralPath $Path -Encoding utf8 | ForEach-Object { ConvertFrom-Json -InputObject $_ -AsHashtable })
    $value=Canonical $objects
  } else { $value=Canonical (Get-Content -LiteralPath $Path -Encoding utf8 -Raw | ConvertFrom-Json -AsHashtable) }
  return [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($value))).ToLowerInvariant()
}
$scenarios=[ordered]@{}
foreach($dir in @($Standalone,$AppCompat)) {
  foreach($path in Get-ChildItem -LiteralPath $dir -Filter '*-checks.json') {
    $checks=Get-Content -LiteralPath $path.FullName -Encoding utf8 -Raw | ConvertFrom-Json -AsHashtable
    foreach($key in $checks.Keys) {
      if($checks[$key].status -ne 'PASS') { throw "Failed or missing scenario: $key" }
      $scenarios[$key]=@{status='PASS'}
    }
  }
}
$standaloneHash=JsonHash (Join-Path $Standalone 'compatibility-result.json')
$appHash=JsonHash (Join-Path $AppCompat 'compatibility-result.json')
if($standaloneHash -ne $appHash) { throw 'E1-04: dependency environments differ.' }
$crossTraces=@{}
foreach($dir in @($Standalone,$AppCompat)) {
  $items=@(Get-Content -LiteralPath (Join-Path $dir 'compatibility-traces.jsonl') -Encoding utf8 | ForEach-Object {
    $item=ConvertFrom-Json -InputObject $_ -AsHashtable
    $item.Remove('scenarioId') # E1-01 and E1-02 are environment labels, not algorithm inputs.
    $item
  })
  $crossTraces[$dir]=Canonical $items
}
if($crossTraces[$Standalone] -ne $crossTraces[$AppCompat]) { throw 'E1-04: Good/Again or recovery traces differ.' }
$scenarios['E1-04']=@{status='PASS';semanticHash=$standaloneHash;allCompatibilityCallsEqual=$true}
$expected=@((1..4|ForEach-Object {'E1-{0:00}' -f $_})+(1..9|ForEach-Object {'E2-{0:00}' -f $_})+(1..10|ForEach-Object {'E3-{0:00}' -f $_}))
foreach($id in $expected) { if(-not $scenarios.Contains($id)) { throw "NOT_RUN: $id" } }
if($scenarios.Count -ne 23) { throw 'Unexpected scenario denominator.' }
$repro=[ordered]@{}
foreach($name in @('compatibility-checks.json','compatibility-traces.jsonl','compatibility-result.json','core-checks.json','core-traces.jsonl','business-checks.json','business-traces.jsonl','time-adaptation.jsonl')) {
  $a=JsonHash (Join-Path $Standalone $name)
  $b=JsonHash (Join-Path $Replay $name)
  if($a -ne $b) { throw "Replay mismatch: $name" }
  $repro[$name]=$a
}
$result=[ordered]@{status='ENGINEERING_FEASIBLE_WITH_OPEN_POLICY';realLearningEffect='NOT_EVALUATED';scenarioCount=23;passed=23;failed=0;blocked=0;notRun=0;scenarios=$scenarios;independentFormulaTolerance='max(1e-8,1e-8*max(abs(a),abs(b)))';replayHashes=$repro;scope='Fixed library probes and single-threaded memory simulation; no production transaction or concurrency verification.'}
New-Item -ItemType Directory -Force (Split-Path -Parent $Output) | Out-Null
$result | ConvertTo-Json -Depth 30 | Set-Content -LiteralPath $Output -Encoding utf8NoBOM
Write-Output '23/23 scenarios PASS; cross-environment restoration and independent-process replay PASS.'

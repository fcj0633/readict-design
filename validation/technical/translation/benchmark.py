"""M07-V01: bounded, sequential, resumable real-API comparison. Stdlib CLI."""
import argparse
import hashlib
import importlib.metadata
import json
import math
import os
from pathlib import Path
import platform
import random
import statistics
import sys
import time
from datetime import datetime, timezone

import providers

ROOT = Path(__file__).resolve().parent
ART = ROOT / ".artifacts"
ORDER = ["alimt", "qwen", "hunyuan"]
MAX_CALLS = 75
RESERVE_CNY = 0.05  # conservative operational allowance, not an invoice guarantee
PRICES = {"alimt": {"chars": 50}, "qwen": {"input": .7, "output": 1.95}, "hunyuan": {"input": .5, "output": 2}}
PRICES_DATE = "2026-11-30"


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def read(path, default=None):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def utc():
    return datetime.now(timezone.utc).isoformat()


def samples(path):
    data = Path(path).read_bytes()
    items = json.loads(data)["samples"]
    if len(items) != 20 or len({s["id"] for s in items}) != 20 or [s["id"] for s in items] != [f"S{i:02d}" for i in range(1, 21)]:
        raise ValueError("Expected unchanged S01-S20")
    if any(not isinstance(s["text"], str) or not 0 < len(s["text"]) <= 400 for s in items):
        raise ValueError("Invalid or over-budget sample length")
    return items, hashlib.sha256(data).hexdigest()


def preflight(selected, items):
    valid = True
    for provider in selected:
        for name in providers.NAMES[provider]:
            value = os.environ.get(name, "")
            status = "MISSING" if not value.strip() else "INVALID_WHITESPACE" if value != value.strip() else "SET"
            print(name + ": " + status)
            valid &= status == "SET"
        if provider != "alimt" and valid:
            providers.base_url(provider)
    # These source texts are short; budget reserves are intentionally much higher than expected cost.
    if (len(items) + 1) * len(selected) * RESERVE_CNY > 5:
        raise ValueError("Plan exceeds conservative budget")
    print("SAMPLES", len(items), "SOURCE_CHARS", sum(len(s["text"]) for s in items))
    if not valid:
        raise ValueError("Environment preflight failed (values withheld)")


def calls(folder):
    path = folder / "calls.jsonl"
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line] if path.exists() else []


def cost(record):
    price = PRICES[record["provider"]]
    if record["provider"] == "alimt":
        value = record.get("billed_chars")
        return value * price["chars"] / 1e6 if value is not None else None
    if record.get("cached_input_tokens") not in (None, 0):
        return None  # No cache discount assumed without a verified price rule.
    a, b = record.get("input_tokens"), record.get("output_tokens")
    return (a * price["input"] + b * price["output"]) / 1e6 if a is not None and b is not None else None


class LedgerLock:
    def __enter__(self):
        import msvcrt
        ART.mkdir(exist_ok=True)
        self.file = (ART / "budget.lock").open("a+b")
        if self.file.tell() == 0:
            self.file.write(b"0"); self.file.flush()
        self.file.seek(0)
        msvcrt.locking(self.file.fileno(), msvcrt.LK_NBLCK, 1)
        return self

    def __exit__(self, *_):
        import msvcrt
        self.file.seek(0)
        msvcrt.locking(self.file.fileno(), msvcrt.LK_UNLCK, 1)
        self.file.close()


def live(args, selected, items, digest, _clients=None, _started=None):
    if not args.live:
        raise ValueError("Real calls require --live")
    preflight(selected, items)
    if datetime.now(timezone.utc).date().isoformat() != PRICES_DATE:
        raise ValueError("Reverify catalog prices and PRICES_DATE before a new live run")
    for name in selected:
        if name == "qwen":
            host = providers.urlsplit(providers.base_url(name)).hostname
            if host != "dashscope.aliyuncs.com" and not host.endswith(".cn-beijing.maas.aliyuncs.com"):
                raise ValueError("Frozen Qwen prices cover Beijing only")
        if name == "hunyuan" and providers.urlsplit(providers.base_url(name)).hostname != "tokenhub.tencentmaas.com":
            raise ValueError("Frozen Hunyuan prices cover Guangzhou only")
    providers.direct_process()
    run_id = args.run or datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ-") + digest[:8]
    if not all(c.isalnum() or c in "-_" for c in run_id):
        raise ValueError("Invalid run id")
    folder = ART / run_id
    manifest_path = folder / "run.json"
    manifest = read(manifest_path)
    if manifest is None:
        if args.command != "smoke":
            raise ValueError("Start with smoke")
        manifest = {"run_id": run_id, "created_utc": utc(), "samples_sha256": digest, "python": platform.python_version(), "packages": {n: importlib.metadata.version(n) for n in ["requests", "alibabacloud_alimt20181012", "alibabacloud-tea-openapi", "alibabacloud-tea-util"]}, "network": "local Windows, direct process, no environment proxy", "timeouts_seconds": [3, 15], "call_limit": MAX_CALLS, "budget_cap_cny": 5, "reserve_per_attempt_cny": RESERVE_CNY, "prices_checked": "2026-11-30", "catalog_prices": PRICES, "actual_charge_cny": None, "actual_charge_note": "Not returned by translation APIs; account bill not available", "protocols": {}}
    if manifest["samples_sha256"] != digest:
        raise ValueError("Sample hash changed; do not combine runs")
    records = calls(folder)
    selected = [s for s in selected if args.command == "smoke" or any(r["provider"] == s and r["phase"] == "smoke" and r["status"] == "success" for r in records)]
    if not selected:
        raise ValueError("No smoke-successful provider selected")
    budget = read(ART / "budget.json", {"task": "M07-V01", "attempts": []})
    clients = _clients if _clients is not None else {}
    for name in selected:
        protocol = args.hunyuan_protocol if name == "hunyuan" else None
        if name not in clients:
            clients[name] = providers.create(name, protocol)
        if args.command == "run" and manifest["protocols"].get(name) != clients[name].protocol:
            raise ValueError("Benchmark protocol differs from successful smoke")
    start = _started if _started is not None else time.perf_counter()
    disabled = set()
    sequence = [(items[15], selected)] if args.command == "smoke" else [(sample, [s for s in ORDER[i % 3:] + ORDER[:i % 3] if s in selected]) for i, sample in enumerate(items)]
    print("RUN", run_id, "PROVIDERS", ",".join(selected), "PLANNED_SLOTS", sum(len(names) for _, names in sequence), flush=True)
    for sample, names in sequence:
        for name in names:
            if name in disabled:
                continue
            prior = [r for r in records if r["provider"] == name and r["phase"] == args.command.replace("run", "benchmark") and r["sample_id"] == sample["id"]]
            reserved = [r for r in budget["attempts"] if r["run_id"] == run_id and r["provider"] == name and r["phase"] == args.command.replace("run", "benchmark") and r["sample_id"] == sample["id"]]
            if reserved and not (args.command == "smoke" and args.retry_smoke and len(reserved) < 2 and prior and all(r["status"] != "success" for r in prior)):
                print("SKIP_EXISTING", name, sample["id"], flush=True); continue
            if len(budget["attempts"]) >= MAX_CALLS or (len(budget["attempts"]) + 1) * RESERVE_CNY > 5 or time.perf_counter() - start >= 1800:
                raise ValueError("Request, cost reserve or wall-time budget exhausted")
            entry = {"call_id": len(budget["attempts"]) + 1, "run_id": run_id, "phase": "smoke" if args.command == "smoke" else "benchmark", "sample_id": sample["id"], "provider": name, "reserved_utc": utc(), "state": "unknown_until_response"}
            budget["attempts"].append(entry)
            write(ART / "budget.json", budget)  # Count even if interrupted or response is lost.
            client = clients[name]
            record = {**entry, "attempt": len(reserved) + 1, "source_chars": len(sample["text"]), "text": sample["text"], "model_requested": client.model, "protocol": client.protocol, "actual_charge_cny": None}
            record.update(client.translate(sample["text"]))
            record["completed_utc"] = utc()
            record["estimated_cost_cny"] = cost(record)
            record.pop("state")
            folder.mkdir(parents=True, exist_ok=True)
            with (folder / "calls.jsonl").open("a", encoding="utf-8") as f:
                f.write(json.dumps(record, ensure_ascii=False) + "\n"); f.flush(); os.fsync(f.fileno())
            records.append(record)
            entry["state"] = "completed"; write(ART / "budget.json", budget)
            if record["status"] == "success" and args.command == "smoke":
                manifest["protocols"][name] = client.protocol
            manifest["actual_requests_this_run"] = sum(r["run_id"] == run_id for r in budget["attempts"])
            manifest["task_requests_total"] = len(budget["attempts"])
            write(manifest_path, manifest)
            print(name, sample["id"], record["status"], record["elapsed_ms"], "ms", record.get("http_status"), record.get("error_kind"), flush=True)
            if record.get("error_kind") == "quota":
                disabled.add(name)
            if record["status"] == "success" and record["estimated_cost_cny"] is None:
                disabled.add(name)
                print("STOP_PROVIDER_USAGE_UNAVAILABLE", name, flush=True)
            time.sleep(.3)
    if args.command == "smoke" and args.then_run:
        successful = [name for name in selected if name not in disabled and manifest["protocols"].get(name) == clients[name].protocol]
        if not successful:
            raise ValueError("No successful smoke; benchmark not started")
        # Reuse exactly the smoke clients in this process, with no extra warm-up requests.
        args.command = "run"
        args.run = run_id
        live(args, successful, items, digest, _clients=clients, _started=start)
    print("FINISHED", run_id, "TASK_ATTEMPTS", len(read(ART / "budget.json")["attempts"]), flush=True)


def blind(folder, items):
    if (folder / "blind.json").exists():
        raise ValueError("Blind set already exists; do not overwrite")
    records = [r for r in calls(folder) if r["phase"] == "benchmark"]
    rng = random.Random(73001)
    output, mapping = [], {}
    for sample in items:
        names = ORDER.copy(); rng.shuffle(names)
        options = {}
        for letter, name in zip("ABC", names):
            row = next((r for r in records if r["sample_id"] == sample["id"] and r["provider"] == name), None)
            options[letter] = row["translation"] if row and row["status"] == "success" else None
            mapping[sample["id"] + ":" + letter] = name
        output.append({**sample, "options": options})
    write(folder / "blind.json", output)
    write(folder / "blind-map.json", mapping)
    print("BLIND_READY", len(output), "Mapping withheld from review output")


def summarize(folder, items):
    rating_path = folder / "ratings.json"
    ratings = read(rating_path)
    if not ratings or len(ratings) != 60:
        raise ValueError("Complete and freeze 60 anonymous ratings first")
    # Hash evidence is written before the provider map is read.
    frozen = {"ratings_sha256": hashlib.sha256(rating_path.read_bytes()).hexdigest(), "reviewer": "Codex AI single-rater; no human review by user instruction", "frozen_utc": utc()}
    if (folder / "review-frozen.json").exists() and read(folder / "review-frozen.json")["ratings_sha256"] != frozen["ratings_sha256"]:
        raise ValueError("Frozen ratings changed")
    if not (folder / "review-frozen.json").exists(): write(folder / "review-frozen.json", frozen)
    mapping = read(folder / "blind-map.json")
    records = [r for r in calls(folder) if r["phase"] == "benchmark"]
    summaries = {}
    unblinded = []
    for rating in ratings:
        if not (0 <= rating["accuracy"] <= 5 and 0 <= rating["fluency"] <= 5 and isinstance(rating["critical"], bool)):
            raise ValueError("Invalid rating")
        unblinded.append({**rating, "provider": mapping[rating["sample_id"] + ":" + rating["option"]]})
    if len({(r["sample_id"], r["option"]) for r in ratings}) != 60:
        raise ValueError("Duplicate or incomplete ratings")
    for name in ORDER:
        rows = [r for r in records if r["provider"] == name]
        scores = [r for r in unblinded if r["provider"] == name]
        success = [r for r in rows if r["status"] == "success"]
        times = sorted(r["elapsed_ms"] for r in success)
        expenses = [r["estimated_cost_cny"] for r in success]
        valid = sum(r["status"] == "success" and not any(x["sample_id"] == r["sample_id"] and "format" in x["error_tags"] for x in scores) for r in rows)
        summaries[name] = {"attempted": len(rows), "success": len(success), "failed": len(rows) - len(success), "skipped": 20 - len(rows), "critical": sum(s["critical"] for s in scores), "accuracy": sum(s["accuracy"] for s in scores) / 20, "fluency": sum(s["fluency"] for s in scores) / 20, "p50_ms": statistics.median(times) if times else None, "p95_ms": times[math.ceil(.95 * len(times)) - 1] if times else None, "min_ms": min(times) if times else None, "max_ms": max(times) if times else None, "valid_outputs": valid, "catalog_cost_cny": sum(expenses) if success and all(x is not None for x in expenses) else None, "actual_charge_cny": None}
        summaries[name]["cny_per_1000"] = summaries[name]["catalog_cost_cny"] / len(success) * 1000 if summaries[name]["catalog_cost_cny"] is not None else None
    comparable = [s for s in summaries.values() if s["attempted"]]
    cost_available = all(s["cny_per_1000"] is not None for s in comparable)
    least = min(s["cny_per_1000"] for s in comparable) if cost_available else None
    for s in summaries.values():
        s["score_max"] = 100 if cost_available else 95
        s["Q"] = 50 * s["accuracy"] / 5; s["F"] = 15 * s["fluency"] / 5
        s["L"] = 25 * min(1, 2000 / s["p50_ms"]) if s["success"] >= 18 else None
        s["S"] = 5 * s["valid_outputs"] / 20
        s["C"] = (5 * min(1, least / s["cny_per_1000"]) if s["cny_per_1000"] else 5) if cost_available and s["attempted"] else None
        s["score"] = s["Q"] + s["F"] + s["L"] + s["S"] + (s["C"] or 0) if s["L"] is not None else None
    write(folder / "summary.json", summaries)
    write(folder / "ratings-unblinded.json", unblinded)
    print(json.dumps(summaries, ensure_ascii=False, indent=2))


def main():
    parser = argparse.ArgumentParser(__doc__)
    parser.add_argument("command", choices=["preflight", "smoke", "run", "blind", "summarize"])
    parser.add_argument("--providers", default="alimt,qwen,hunyuan")
    parser.add_argument("--samples", default=str(ROOT / "samples.json"))
    parser.add_argument("--run")
    parser.add_argument("--live", action="store_true")
    parser.add_argument("--retry-smoke", action="store_true")
    parser.add_argument("--then-run", action="store_true", help="Smoke then benchmark using the same clients (no extra warm-up)")
    parser.add_argument("--hunyuan-protocol", choices=["translations", "chat"], default="translations")
    args = parser.parse_args()
    selected = args.providers.split(",")
    if not selected or len(selected) != len(set(selected)) or any(n not in ORDER for n in selected):
        raise ValueError("Unknown or duplicate provider")
    items, digest = samples(args.samples)
    if args.command == "preflight":
        preflight(selected, items); print("SHA256", digest)
    elif args.command in ("smoke", "run"):
        with LedgerLock(): live(args, selected, items, digest)
    else:
        if not args.run or not all(c.isalnum() or c in "-_" for c in args.run):
            raise ValueError("Valid --run required")
        folder = ART / args.run
        if args.command == "blind": blind(folder, items)
        else: summarize(folder, items)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, FileNotFoundError) as exc:
        print("STOP:", str(exc))  # Only our own controlled validation messages.
        sys.exit(2)
    except Exception:
        print("STOP: internal error; raw exception withheld to protect credentials")
        sys.exit(3)

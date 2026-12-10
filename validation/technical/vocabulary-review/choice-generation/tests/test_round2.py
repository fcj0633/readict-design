"""Only the new pool switch, budget comparison and independent checks."""
import copy
import unittest
from test_experiment import CONFIG, Fixture, fixture
from choice_exp.automatic import Checker, automatic_summary, keys
from choice_exp.generator import Generator, comparison_keys


class RoundTwoTests(unittest.TestCase):
    def test_unknown_pool_opt_in_and_known_results_unchanged(self):
        b=fixture()
        b.add('unknown',[('待定含义','unknown')])
        off, on = Generator(b,CONFIG), Generator(b,dict(CONFIG,unknownPosGeneralPool=True))
        sample={'sampleId':'unknown','lemmaKey':'unknown'}
        self.assertEqual(off.generate(sample,'A',1)['reason'],'POS_UNKNOWN')
        generated=on.generate(sample,'A',1)
        self.assertEqual(generated['status'],'GENERATED')
        self.assertEqual(generated['candidateMode'],'POS_UNKNOWN_POOL')
        self.assertEqual(Checker(b,on.config).check(generated)['status'],'PASS')
        sample={'sampleId':'known','lemmaKey':'target'}
        a,c=off.generate(sample,'A',1),on.generate(sample,'A',1)
        self.assertEqual(a['options'],c['options'])
        self.assertEqual(a['candidateOrderHash'],c['candidateOrderHash'])

    def test_60_preserves_long_group_and_independent_checker_rejects_tampering(self):
        b=fixture()
        b.add('long',[('原始完整释义'*9,'verb'),('短义','noun')])
        forty=Generator(b,CONFIG)
        sixty=Generator(b,dict(CONFIG,maxOptionLength=60))
        self.assertEqual(forty.options['long']['displayZh'],'短义')
        self.assertTrue(sixty.options['long']['displayZh'].startswith('原始完整释义'*9))
        a=sixty.generate({'sampleId':'s','lemmaKey':'target'},'A',1)
        check=Checker(b,sixty.config)
        self.assertEqual(check.check(a)['status'],'PASS')
        changed=copy.deepcopy(a)
        changed['options'][0]['groups'][0]['zh']='被改写'
        self.assertEqual(check.check(changed)['status'],'FAIL')
        changed=copy.deepcopy(a)
        changed['candidateMode']='POS_UNKNOWN_POOL'
        self.assertEqual(check.check(changed)['status'],'FAIL')
        changed=copy.deepcopy(a)
        changed['displayHeadword']='wrong'
        self.assertEqual(check.check(changed)['status'],'FAIL')
        self.assertEqual(check.check(a,{'sampleId':'different','lemmaKey':'target'})['status'],'FAIL')

    def test_independent_text_rules_and_search_fallback(self):
        for text in ['收费； 要价','（括号，内部）；词义','【说明，内部】、其他','没有耐心的','文字\u3000字母a，b']:
            self.assertEqual(keys(text,CONFIG),comparison_keys(text,CONFIG))
        b=Fixture()
        b.add('one',[('鼓励','verb')])
        cfg=dict(CONFIG,unknownPosGeneralPool=True)
        a=Generator(b,cfg).generate({'sampleId':'s','lemmaKey':'one'},'A',1)
        c=Checker(b,cfg).check(a)
        self.assertEqual(a['reason'],'POOL_EXHAUSTED')
        self.assertEqual(c['status'],'PASS')
        s=automatic_summary([a],[c])
        self.assertEqual(s['status'],'AUTOMATED_COVERAGE_BELOW_TARGET')
        self.assertEqual(s['semanticStatus'],'NOT_EVALUATED')
        self.assertNotIn('P',s)


if __name__=='__main__':
    unittest.main()

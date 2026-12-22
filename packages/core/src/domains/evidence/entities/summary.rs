use crate::domains::evidence::entities::report::{Report, ReportKind, Verdict};
use crate::shared::codes::codes;

codes! {
    /// What the current independent tests of a product say together.
    Standing, "standing" {
        /// No current test is known. This is not a pass.
        Untested = "untested",
        Passed = "passed",
        Failed = "failed",
        /// Tests disagree, or one had mixed results.
        Conflicting = "conflicting",
        /// Tests exist, but none draws a conclusion.
        Inconclusive = "inconclusive",
    }
}

#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct Tally {
    pub positive: u32,
    pub negative: u32,
    pub mixed: u32,
    pub neutral: u32,
}

impl Tally {
    fn add(&mut self, verdict: Verdict) {
        match verdict {
            Verdict::Positive => self.positive += 1,
            Verdict::Negative => self.negative += 1,
            Verdict::Mixed => self.mixed += 1,
            Verdict::Neutral => self.neutral += 1,
        }
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct EvidenceSummary {
    pub standing: Standing,
    pub tests: Tally,
    pub news: Tally,
    /// Reports about an earlier version of the product, not counted above.
    pub outdated: u32,
}

/// Counts the reports of one product.
pub fn summarize<'a>(reports: impl IntoIterator<Item = &'a Report>) -> EvidenceSummary {
    let mut tests = Tally::default();
    let mut news = Tally::default();
    let mut outdated = 0;
    for report in reports {
        if report.outdated.is_some() {
            outdated += 1;
            continue;
        }
        match report.draft.kind {
            ReportKind::Test => tests.add(report.draft.verdict),
            ReportKind::News => news.add(report.draft.verdict),
        }
    }
    let standing = match tests {
        Tally { mixed: 1.., .. } => Standing::Conflicting,
        Tally {
            positive: 1..,
            negative: 1..,
            ..
        } => Standing::Conflicting,
        Tally { positive: 1.., .. } => Standing::Passed,
        Tally { negative: 1.., .. } => Standing::Failed,
        Tally { neutral: 1.., .. } => Standing::Inconclusive,
        _ => Standing::Untested,
    };
    EvidenceSummary {
        standing,
        tests,
        news,
        outdated,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::report;

    fn standing(reports: &[(ReportKind, Verdict)]) -> Standing {
        let reports: Vec<Report> = reports
            .iter()
            .map(|(kind, verdict)| report(*kind, *verdict))
            .collect();
        summarize(&reports).standing
    }

    #[test]
    fn never_reads_missing_tests_as_a_pass() {
        assert_eq!(standing(&[]), Standing::Untested);
        assert_eq!(
            standing(&[(ReportKind::News, Verdict::Positive)]),
            Standing::Untested
        );
        let mut old = report(ReportKind::Test, Verdict::Positive);
        old.outdated = Some("New recipe".to_owned());
        let summary = summarize([&old]);
        assert_eq!(summary.standing, Standing::Untested);
        assert_eq!(summary.outdated, 1);
    }

    #[test]
    fn shows_disagreement() {
        let test = |verdict| (ReportKind::Test, verdict);
        assert_eq!(standing(&[test(Verdict::Positive)]), Standing::Passed);
        assert_eq!(standing(&[test(Verdict::Negative)]), Standing::Failed);
        assert_eq!(standing(&[test(Verdict::Neutral)]), Standing::Inconclusive);
        assert_eq!(standing(&[test(Verdict::Mixed)]), Standing::Conflicting);
        assert_eq!(
            standing(&[test(Verdict::Positive), test(Verdict::Negative)]),
            Standing::Conflicting
        );
    }
}

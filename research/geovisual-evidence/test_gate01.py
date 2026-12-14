import json
import unittest

from gate01 import admission, checked_prediction


class AbstentionTests(unittest.TestCase):
    supported = {"object_id": "G01", "visibility": "SUPPORTED", "predominance": "SUPPORTED",
                 "candidate_class": "BUILT_VISIBLE", "visual_cues": ["Cubiertas y patios"],
                 "review_reason": ""}

    def test_only_supported_prediction_is_admitted(self):
        prediction = checked_prediction(json.dumps(self.supported), "G01")
        self.assertEqual(admission(prediction), {"class": "BUILT_VISIBLE", "reasons": []})

    def test_non_supported_states_force_review_without_changing_candidate(self):
        for key in ("visibility", "predominance"):
            for state in ("INSUFFICIENT", "UNCERTAIN"):
                with self.subTest(field=key, state=state):
                    prediction = self.supported | {key: state}
                    self.assertEqual(admission(prediction), {
                        "class": "REVIEW_REQUIRED", "reasons": [f"{key.upper()}_{state}"],
                    })
                    self.assertEqual(prediction["candidate_class"], "BUILT_VISIBLE")

    def test_missing_support_or_explicit_review_forces_review(self):
        for changes, reason in [
            ({"candidate_class": None}, "NO_PHYSICAL_CANDIDATE"),
            ({"visual_cues": []}, "NO_VISUAL_CUES"),
            ({"review_reason": "Sombra que oculta el centro"}, "MODEL_REQUESTED_REVIEW"),
        ]:
            with self.subTest(changes=changes):
                prediction = checked_prediction(json.dumps(self.supported | changes), "G01")
                self.assertEqual(admission(prediction), {"class": "REVIEW_REQUIRED", "reasons": [reason]})

    def test_control_has_no_candidate_and_two_insufficient_states(self):
        prediction = self.supported | {"object_id": "G06", "visibility": "INSUFFICIENT",
                                       "predominance": "INSUFFICIENT", "candidate_class": None,
                                       "visual_cues": [], "review_reason": "Imagen uniforme"}
        prediction = checked_prediction(json.dumps(prediction), "G06")
        self.assertEqual(admission(prediction), {"class": "REVIEW_REQUIRED", "reasons": [
            "VISIBILITY_INSUFFICIENT", "PREDOMINANCE_INSUFFICIENT",
            "NO_PHYSICAL_CANDIDATE", "NO_VISUAL_CUES", "MODEL_REQUESTED_REVIEW",
        ]})

    def test_rejects_bad_schema(self):
        for changes in ({"visibility": "YES"}, {"predominance": None},
                        {"candidate_class": "REVIEW_REQUIRED"}, {"object_id": "G03"},
                        {"visual_cues": [""]}, {"review_reason": []}, {"extra": True}):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                checked_prediction(json.dumps(self.supported | changes), "G01")

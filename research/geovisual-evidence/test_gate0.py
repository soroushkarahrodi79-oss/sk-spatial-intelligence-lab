import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from osgeo import ogr

from gate0 import checked_prediction, grid, image_payload


class Gate0Tests(unittest.TestCase):
    def test_grid_includes_both_components(self):
        polygon = ogr.CreateGeometryFromWkt(
            "MULTIPOLYGON (((0 0,0 1,1 1,1 0,0 0)),((9 9,9 10,10 10,10 9,9 9)))"
        )
        self.assertEqual(grid(polygon), ([-5, -5, 15, 15], (200, 200)))

    def test_invalid_polygon_is_rejected(self):
        bowtie = ogr.CreateGeometryFromWkt("POLYGON ((0 0,5 5,0 5,5 0,0 0))")
        with self.assertRaisesRegex(ValueError, "invalid or empty"):
            grid(bowtie)

    def test_missing_and_changed_images_are_rejected(self):
        with TemporaryDirectory() as directory:
            image = Path(directory) / "missing.png"
            with self.assertRaisesRegex(ValueError, "missing or changed"):
                image_payload(image, "0" * 64)
            image.write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "missing or changed"):
                image_payload(image, "0" * 64)

    def test_prediction_validation(self):
        prediction = {"object_id": "G01", "class": "BUILT_VISIBLE",
                      "visual_cues": ["Cubiertas y patios"], "abstention_reason": ""}
        self.assertEqual(checked_prediction(json.dumps(prediction), "G01"), prediction)
        abstention = dict(prediction, **{"class": "REVIEW_REQUIRED", "visual_cues": [],
                                        "abstention_reason": "Sombra dominante"})
        self.assertEqual(checked_prediction(json.dumps(abstention), "G01"), abstention)
        for changes in ({"class": "UNKNOWN"}, {"object_id": "G02"}, {"extra": True},
                        {"visual_cues": "Tejados"}, {"abstention_reason": "Sombra"},
                        {"class": "REVIEW_REQUIRED"}):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                checked_prediction(json.dumps(prediction | changes), "G01")

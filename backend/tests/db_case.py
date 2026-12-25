import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from app import main


class DatabaseCase(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "test.sqlite3"
        self.db = main.Store(self.path)
        self.enterContext(patch.object(main, "store", return_value=self.db))
        self.enterContext(patch.dict("os.environ", {"GEMINI_API_KEY": ""}))

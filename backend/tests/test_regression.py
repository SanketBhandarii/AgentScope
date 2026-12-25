from db_case import DatabaseCase


from fastapi import HTTPException

from app import main


class RegressionTests(DatabaseCase):
    def test_new_case_is_unrun_and_idempotent(self):
        cases = main.get_workspace().regression_tests
        self.assertTrue(all(t.status_v1 == t.status_v2 == "unrun" for t in cases))
        def create(trace_id):
            return main.create_regression_test(main.CreateRegressionRequest(trace_id=trace_id)).model_dump()

        with self.assertRaises(HTTPException) as caught:
            create("unknown")
        self.assertEqual(caught.exception.status_code, 404)
        trace_id = main.get_workspace().traces[-1].id
        case = create(trace_id)
        self.assertEqual((case["status_v1"], case["status_v2"]), ("unrun", "unrun"))
        self.assertEqual(create(trace_id), case)
        self.assertEqual(len(main.get_workspace().regression_tests), len(cases) + 1)

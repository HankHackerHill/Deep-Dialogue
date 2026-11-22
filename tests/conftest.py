"""Shared pytest settings.

tests/test_probe.py is the v1.0 harness check, written as a script that runs at
import time (it starts a stand-in server and changes directory). pytest must not
import it; tests/test_probe_v11.py runs it as a subprocess instead.
"""
collect_ignore = ["test_probe.py", "mock_server.py"]

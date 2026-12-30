"""Standalone script: initialises DB and starts Flask, logging to backend.log"""
import sys, os, subprocess, pathlib

root = pathlib.Path(__file__).parent
log  = root / "backend.log"

proc = subprocess.Popen(
    [sys.executable, str(root / "app.py")],
    stdout=open(log, "w"),
    stderr=subprocess.STDOUT,
    cwd=str(root),
)
print(f"Flask PID {proc.pid} started. Log: {log}")
proc.wait()

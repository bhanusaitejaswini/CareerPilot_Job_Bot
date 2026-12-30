import sys
errors = []
for mod in ["flask", "flask_cors", "requests", "PyPDF2", "docx"]:
    try:
        __import__(mod)
    except ImportError as e:
        errors.append(str(e))
if errors:
    print("MISSING:", errors)
    sys.exit(1)
else:
    print("All packages OK")

from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3, os, re, requests, concurrent.futures
from collections import Counter

try:
    from PyPDF2 import PdfReader
except Exception:
    PdfReader = None

try:
    from docx import Document
except Exception:
    Document = None

app = Flask(__name__)
CORS(app)
DB_PATH = os.path.join(os.path.dirname(__file__), "careerpilot.db")
HEADERS  = {"User-Agent": "CareerPilotStudentProject/1.0"}

# ── Location data ─────────────────────────────────────────────────────────────
INDIA_CITIES = [
    "hyderabad", "bangalore", "bengaluru", "pune", "mumbai", "chennai",
    "delhi", "new delhi", "noida", "gurugram", "gurgaon", "kolkata",
    "ahmedabad", "jaipur", "kochi", "indore", "bhopal", "chandigarh",
    "coimbatore", "nagpur", "vizag", "visakhapatnam", "india"
]
REMOTE_TERMS = ["remote", "worldwide", "anywhere", "global", "work from home", "wfh"]

CITY_ALIASES = {
    "bengaluru":  ["bengaluru", "bangalore"],
    "bangalore":  ["bangalore", "bengaluru"],
    "hyderabad":  ["hyderabad"],
    "gurugram":   ["gurugram", "gurgaon"],
    "gurgaon":    ["gurgaon", "gurugram"],
    "mumbai":     ["mumbai", "bombay"],
    "delhi":      ["delhi", "new delhi", "noida", "ncr"],
    "noida":      ["noida", "delhi", "ncr"],
    "india":      INDIA_CITIES,
}


def _normalize_city(value):
    city = (value or "").strip().lower()
    aliases = {
        "banglore": "Bangalore",
        "bangalore": "Bangalore",
        "bengaluru": "Bangalore",
        "hydrabad": "Hyderabad",
        "hyderabad": "Hyderabad",
        "vizag": "Visakhapatnam",
    }
    return aliases.get(city, city.title())


def _loc_match(user_loc: str, job_loc: str) -> bool:
    """
    Return True if the job should appear for this location query.
    Rules:
      - No location typed → show everything
      - Location typed → show jobs whose location contains the search term(s)
                         OR jobs that are remote/worldwide (applicable from anywhere)
    """
    if not user_loc:
        return True

    u = _normalize_city(user_loc).lower()
    j = job_loc.lower()

    # Always show remote/worldwide jobs regardless of location typed
    if any(r in j for r in REMOTE_TERMS):
        return True

    # Expand aliases
    terms = CITY_ALIASES.get(u, [u])
    return any(t in j for t in terms)


# ── Experience filter ─────────────────────────────────────────────────────────
FRESHER_KW = ["fresher", "fresh graduate", "entry level", "entry-level",
              "0 year", "0-1 year", "no experience", "trainee", "intern",
              "junior", "graduate trainee", "associate"]
SENIOR_KW  = ["senior", "lead", "principal", "staff engineer", "manager",
              "director", "head of", "vp ", "vice president", "architect"]

def _exp_match(hay: str, exp: str) -> bool:
    if exp == "Any":
        return True
    h = hay.lower()
    fresher = any(k in h for k in FRESHER_KW)
    senior  = any(k in h for k in SENIOR_KW)
    if exp in ("Fresher", "0-1 Year"):  return fresher or not senior
    if exp == "2-5 Years":              return not senior and not fresher
    if exp == "5-10 Years":             return senior or any(k in h for k in ["5+","5 year","6 year","7 year"])
    if exp == "10+ Years":              return any(k in h for k in ["10+","10 year","15 year","director","head of","vp ","vice president","principal"])
    return True


# ── DB ────────────────────────────────────────────────────────────────────────
def db():
    c = sqlite3.connect(DB_PATH); c.row_factory = sqlite3.Row; return c

def init_db():
    with db() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS profile (
            id INTEGER PRIMARY KEY CHECK(id=1),
            name TEXT DEFAULT '', email TEXT DEFAULT '', phone TEXT DEFAULT '',
            location TEXT DEFAULT '', skills TEXT DEFAULT '', resume_name TEXT DEFAULT '')""")
        c.execute("INSERT OR IGNORE INTO profile (id) VALUES (1)")
        c.execute("""CREATE TABLE IF NOT EXISTS applications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            job_title TEXT NOT NULL, company TEXT DEFAULT '', location TEXT DEFAULT '',
            job_url TEXT DEFAULT '', status TEXT DEFAULT 'Interested',
            applied_on TEXT DEFAULT CURRENT_TIMESTAMP, notes TEXT DEFAULT '')""")


# ── Routes ────────────────────────────────────────────────────────────────────
@app.get("/api/health")
def health(): return jsonify({"ok": True})

@app.get("/api/profile")
def get_profile():
    with db() as c: return jsonify(dict(c.execute("SELECT * FROM profile WHERE id=1").fetchone()))

@app.put("/api/profile")
def save_profile():
    d = request.get_json(force=True)
    with db() as c:
        c.execute("UPDATE profile SET name=?,email=?,phone=?,location=?,skills=?,resume_name=? WHERE id=1",
                  [str(d.get(k,""))[:2000] for k in ["name","email","phone","location","skills","resume_name"]])
    return jsonify({"ok": True})


# ── ATS ───────────────────────────────────────────────────────────────────────
def _strip(t): return re.sub(r"<[^>]+>"," ",t or "")

STOP = set("a an the and or for to of in on with from by at as is are be this that it your you we our their they have has will can should must using use used experience years year job role work team company ability strong good knowledge preferred required".split())

def _tokens(text):
    return [w for w in re.findall(r"[a-zA-Z][a-zA-Z0-9+#.]{1,}", (text or "").lower()) if w not in STOP and len(w)>2]

def _extract(file):
    n = file.filename.lower()
    if n.endswith(".pdf"):
        if not PdfReader: raise ValueError("PyPDF2 not installed.")
        return "\n".join(p.extract_text() or "" for p in PdfReader(file.stream).pages)
    if n.endswith(".docx"):
        if not Document: raise ValueError("python-docx not installed.")
        return "\n".join(p.text for p in Document(file).paragraphs)
    raise ValueError("Upload a PDF or DOCX file.")

@app.post("/api/ats")
def ats_check():
    if "resume" not in request.files: return jsonify({"error":"Upload your resume first."}),400
    jd = request.form.get("job_description","").strip()
    if not jd: return jsonify({"error":"Paste the job description first."}),400
    try: rt = _extract(request.files["resume"])
    except Exception as e: return jsonify({"error":str(e)}),400
    jt = _tokens(jd); rs = set(_tokens(rt))
    imp = [w for w,_ in Counter(jt).most_common(35)]
    matched = sorted(set(imp)&rs); missing = [w for w in imp if w not in rs]
    return jsonify({"score":round(len(matched)/max(1,len(set(imp)))*100),
                    "matched_keywords":matched[:25],"missing_keywords":missing[:20],
                    "resume_characters":len(rt),"note":"Keyword-coverage estimate only."})


# ── Job fetchers ──────────────────────────────────────────────────────────────
def _fetch_remotive(query, exp):
    cat = next((v for k,v in {"python":"software-dev","developer":"software-dev",
        "backend":"software-dev","frontend":"software-dev","data":"data",
        "analyst":"data","devops":"devops-sysadmin","qa":"qa"}.items() if k in query.lower()), "software-dev")
    try:
        r = requests.get("https://remotive.com/api/remote-jobs",
                         params={"category":cat,"search":query,"limit":50},timeout=12,headers=HEADERS)
        r.raise_for_status(); raw = r.json().get("jobs",[])
    except Exception as e: return [],str(e)
    out=[]
    for item in raw:
        title=item.get("title",""); company=item.get("company_name","—")
        loc=item.get("candidate_required_location") or "Worldwide"
        tags=[t for t in (item.get("tags") or []) if isinstance(t,str)]
        hay=" ".join([title,_strip(item.get("description",""))[:600]," ".join(tags),company,loc]).lower()
        if not _exp_match(hay,exp): continue
        out.append({"id":str(item.get("id","")),"title":title,"company":company,
                    "location":loc,"remote":True,"tags":tags[:5],
                    "url":item.get("url",""),"created_at":item.get("publication_date",""),
                    "salary":item.get("salary",""),"source":"Remotive"})
    return out,None

def _fetch_remoteok(query, exp):
    tag=re.sub(r"[^a-z0-9]","-",query.split()[0].lower())
    try:
        r=requests.get(f"https://remoteok.com/api?tag={tag}",timeout=12,
                       headers={**HEADERS,"Accept":"application/json"})
        r.raise_for_status(); raw=r.json()
    except Exception as e: return [],str(e)
    out=[]
    for item in raw:
        if not isinstance(item,dict) or "position" not in item: continue
        title=item.get("position",""); company=item.get("company","—")
        loc=item.get("location") or "Remote"
        tags=[t for t in (item.get("tags") or []) if isinstance(t,str)]
        hay=" ".join([title,_strip(item.get("description",""))[:600]," ".join(tags),loc]).lower()
        if not _exp_match(hay,exp): continue
        out.append({"id":str(item.get("id","")),"title":title,"company":company,
                    "location":loc,"remote":True,"tags":tags[:5],
                    "url":item.get("url",item.get("apply_url","")),"created_at":item.get("date",""),
                    "salary":"","source":"RemoteOK"})
    return out,None

def _fetch_himalayas(query, exp):
    sen={"Fresher":"Entry-level","0-1 Year":"Entry-level","2-5 Years":"Mid-level",
         "5-10 Years":"Senior-level","10+ Years":"Senior-level"}.get(exp)
    params={"q":query,"limit":50}
    if sen: params["seniority"]=sen
    try:
        r=requests.get("https://himalayas.app/jobs/api",params=params,timeout=12,headers=HEADERS)
        r.raise_for_status(); raw=r.json().get("jobs",[])
    except Exception as e: return [],str(e)
    out=[]
    for item in raw:
        title=item.get("title",""); company=item.get("companyName","—")
        restr=item.get("locationRestrictions") or []
        loc=", ".join(restr) if restr else "Worldwide"
        tags=(item.get("categories") or [])[:5]
        hay=" ".join([title,_strip(item.get("description",""))[:600]," ".join(tags),loc]).lower()
        if not _exp_match(hay,exp): continue
        s1=item.get("minSalary"); s2=item.get("maxSalary")
        sal=(f"${s1:,}–${s2:,}" if s1 and s2 else f"${s1:,}+" if s1 else "")
        out.append({"id":item.get("guid",""),"title":title,"company":company,
                    "location":loc,"remote":True,"tags":tags,
                    "url":item.get("applicationLink",""),"created_at":"",
                    "salary":sal,"source":"Himalayas"})
    return out,None

def _fetch_arbeitnow(query, location, mode, exp, page):
    try:
        r=requests.get("https://www.arbeitnow.com/api/job-board-api",
                       params={"page":page},timeout=12,headers=HEADERS)
        r.raise_for_status(); raw=r.json().get("data",[])
    except Exception as e: return [],str(e)
    terms=[t.lower() for t in re.findall(r"[a-zA-Z0-9+#.]+",query) if len(t)>1]
    out=[]
    for item in raw:
        title=item.get("title",""); desc=_strip(item.get("description",""))
        tags=item.get("tags") or []; loc=item.get("location","") or "Not specified"
        company=item.get("company_name","—")
        remote=bool(item.get("remote")) or "remote" in loc.lower()
        hay=" ".join([title,desc[:800]," ".join(tags),company,loc]).lower()
        if terms and not any(t in hay for t in terms): continue
        if not _loc_match(location, loc): continue
        if mode=="Remote"  and not remote: continue
        if mode=="Onsite"  and remote:     continue
        if mode=="Hybrid"  and "hybrid" not in hay: continue
        if not _exp_match(hay,exp): continue
        out.append({"id":item.get("slug",""),"title":title,"company":company,
                    "location":loc,"remote":remote,"tags":tags[:5],
                    "url":item.get("url",""),"created_at":str(item.get("created_at","")),
                    "salary":"","source":"Arbeitnow"})
    return out,None


# ── /api/jobs ─────────────────────────────────────────────────────────────────


def _fetch_youth4work(query, location, mode, exp, page):
    """India-focused job listings from Youth4work's public search API."""
    try:
        payload = {
            "query": query or "python",
            "city": _normalize_city(location) if location.lower() not in ("india", "worldwide") else "",
            "type": "full-time",
            "page": max(1, int(page or 1))
        }
        r = requests.post(
            "https://mcp.youth4work.com/api/v1/public/tools/search_jobs",
            json=payload,
            headers=HEADERS,
            timeout=15
        )
        r.raise_for_status()
        raw = r.json().get("results", [])
    except Exception as e:
        return [], str(e)

    out = []
    for item in raw:
        title = item.get("title") or ""
        company = item.get("company") or "Not specified"
        loc = item.get("city") or location or "India"
        job_type = str(item.get("type") or "").lower()
        skills = item.get("skills") or []
        if isinstance(skills, str):
            tags = [x.strip() for x in re.split(r"[,;|]", skills) if x.strip()]
        else:
            tags = list(skills)[:8]

        experience = item.get("experienceYears")
        description = str(item.get("description") or "")
        hay = " ".join([
            title, company, loc, description, " ".join(tags),
            str(experience if experience is not None else "")
        ]).lower()

        if not _exp_match(hay, exp):
            continue

        remote = job_type == "work-from-home" or "remote" in hay
        if mode == "Remote" and not remote:
            continue
        if mode == "Hybrid" and "hybrid" not in hay:
            continue
        if mode == "Onsite" and not any(x in hay for x in ["onsite", "on-site", "office based"]):
            continue

        salary_value = item.get("salaryLakhsPerYear")
        salary = ""
        if salary_value not in (None, "", 0):
            salary = f"₹{salary_value} LPA"

        out.append({
            "id": str(item.get("id") or ""),
            "title": title,
            "company": company,
            "location": loc,
            "remote": remote,
            "work_mode": "Remote" if remote else (
                "Hybrid" if "hybrid" in hay else (
                    "Onsite" if any(x in hay for x in ["onsite", "on-site", "office based"])
                    else "Not specified"
                )
            ),
            "tags": tags[:5],
            "url": item.get("url") or "",
            "created_at": str(item.get("posted") or ""),
            "salary": salary,
            "source": "Youth4work"
        })

    return out, None


@app.get("/api/jobs")
def jobs():
    query = request.args.get("q", "python developer").strip() or "python developer"
    location = request.args.get("location", "").strip()
    mode = request.args.get("mode", "Any")
    exp = request.args.get("exp", "Any")
    page = request.args.get("page", "1")

    all_jobs, errors = [], []

    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
        fs = {
            "arbeitnow": ex.submit(_fetch_arbeitnow, query, location, mode, exp, page),
            "remotive": ex.submit(_fetch_remotive, query, exp),
            "remoteok": ex.submit(_fetch_remoteok, query, exp),
            "himalayas": ex.submit(_fetch_himalayas, query, exp),
            "youth4work": ex.submit(_fetch_youth4work, query, location, mode, exp, page),
        }

        for key, future in fs.items():
            try:
                res, err = future.result(timeout=25)
                if location and key not in ("arbeitnow", "youth4work"):
                    res = [j for j in res if _loc_match(location, j["location"])]
                all_jobs.extend(res)
                if err:
                    errors.append(f"{key}: {err}")
            except Exception as e:
                errors.append(f"{key}: {e}")

    # Remove duplicate listings.
    seen, deduped = set(), []
    for j in all_jobs:
        k = (j["title"].lower().strip(), j["company"].lower().strip())
        if k not in seen:
            seen.add(k)
            deduped.append(j)

    # Put selected-city listings before worldwide remote listings.
    def sort_key(j):
        loc = j["location"].lower()
        u = _normalize_city(location).lower() if location else ""
        terms = CITY_ALIASES.get(u, [u]) if u else []
        if terms and any(t in loc for t in terms if t not in REMOTE_TERMS):
            return 0
        if j.get("remote") or any(r in loc for r in REMOTE_TERMS):
            return 1
        return 2

    deduped.sort(key=sort_key)
    result = deduped[:60]

    if location:
        city_count = sum(1 for j in result if sort_key(j) == 0)
        remote_count = sum(1 for j in result if sort_key(j) == 1)
        msg = (
            f"Showing {city_count} jobs in '{location}' and {remote_count} remote jobs "
            f"(remote jobs are open to candidates in {location} too)."
        )
    else:
        msg = "Showing job listings from India and international remote job boards."

    resp = {
        "jobs": result,
        "count": len(result),
        "sources": "Youth4work · Remotive · RemoteOK · Himalayas · Arbeitnow",
        "message": msg
    }
    if not result:
        resp["error"] = "No listings matched. Try a broader keyword or another location."
    if errors:
        resp["partial_errors"] = errors

    return jsonify(resp)


@app.get("/api/applications")
def list_apps():
    with db() as c: return jsonify([dict(r) for r in c.execute("SELECT * FROM applications ORDER BY id DESC").fetchall()])

@app.post("/api/applications")
def add_app():
    d = request.get_json(force=True)
    if not d.get("job_title"): return jsonify({"error":"Job title required."}),400
    with db() as c:
        cur = c.execute("INSERT INTO applications (job_title,company,location,job_url,status,notes) VALUES (?,?,?,?,'Interested',?)",
                        (d.get("job_title",""),d.get("company",""),d.get("location",""),d.get("job_url",""),d.get("notes","")))
    return jsonify({"ok":True,"id":cur.lastrowid})

@app.patch("/api/applications/<int:aid>")
def update_app(aid):
    d = request.get_json(force=True)
    s = d.get("status")
    if s not in {"Interested","Applied","Pending","Interview","Rejected","Offer"}:
        return jsonify({"error":"Invalid status."}),400
    with db() as c:
        cur = c.execute("UPDATE applications SET status=? WHERE id=?", (s,aid))
    if cur.rowcount==0: return jsonify({"error":"Not found."}),404
    return jsonify({"ok":True})

@app.delete("/api/applications/<int:aid>")
def delete_app(aid):
    with db() as c: c.execute("DELETE FROM applications WHERE id=?", (aid,))
    return jsonify({"ok":True})


if __name__ == "__main__":
    init_db()
    app.run(host="127.0.0.1", port=5000, debug=True)

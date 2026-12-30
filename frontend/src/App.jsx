import React, { useEffect, useMemo, useState } from 'react'
import { LayoutDashboard, Search, FileCheck2, BriefcaseBusiness, UserRound, Settings, Bell, ChevronDown, MapPin, ArrowUpRight, Upload, Sparkles, SlidersHorizontal, Clock3, Building2, Laptop, Trash2, ExternalLink, CheckCircle2, AlertCircle, Menu, X, Plus, RefreshCw } from 'lucide-react'

const API = 'http://127.0.0.1:5000/api'
const nav = [
  ['Dashboard', LayoutDashboard], ['Find jobs', Search], ['ATS checker', FileCheck2],
  ['Applications', BriefcaseBusiness], ['My profile', UserRound], ['Settings', Settings]
]
const roles = ['Python Developer','Junior Python Developer','Backend Developer','Software Engineer','Junior Software Engineer','Full Stack Developer','Web Developer','Data Analyst','IT Support']
const modes = ['Any','Remote','Hybrid','Onsite']
const expLevels = ['Any','Fresher','0-1 Year','2-5 Years','5-10 Years','10+ Years']
const statuses = ['Interested','Applied','Pending','Interview','Rejected','Offer']

async function api(path, options={}) {
  const res = await fetch(API + path, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Request failed')
  return data
}
function initials(name='CareerPilot') { return name.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase() }

export default function App() {
  const [page,setPage] = useState('Dashboard')
  const [mobileNav,setMobileNav] = useState(false)
  const [profile,setProfile] = useState({name:'',email:'',phone:'',location:'',skills:'',resume_name:''})
  const [apps,setApps] = useState([])
  const [jobs,setJobs] = useState([])
  const [query,setQuery] = useState('Python Developer')
  const [location,setLocation] = useState('India')
  const [mode,setMode] = useState('Any')
  const [exp,setExp] = useState('Any')
  const [loadingJobs,setLoadingJobs] = useState(false)
  const [jobError,setJobError] = useState('')
  const [jobMessage,setJobMessage] = useState('')
  const [toast,setToast] = useState('')
  const [atsFile,setAtsFile] = useState(null)
  const [jd,setJd] = useState('')
  const [ats,setAts] = useState(null)
  const [atsLoading,setAtsLoading] = useState(false)
  const [profileSaving,setProfileSaving] = useState(false)
  const [apiOnline,setApiOnline] = useState(false)


  const groupedJobs = useMemo(() => {
    const city = location.trim().toLowerCase()
    const aliases = {
      "banglore": ["banglore", "bangalore", "bengaluru"],
      "bangalore": ["bangalore", "bengaluru", "banglore"],
      "bengaluru": ["bengaluru", "bangalore", "banglore"],
      "hydrabad": ["hydrabad", "hyderabad"],
      "hyderabad": ["hyderabad", "hydrabad"],
      "vizag": ["vizag", "visakhapatnam"],
      "visakhapatnam": ["visakhapatnam", "vizag"]
    }
    const terms = aliases[city] || [city]
    const local = []
    const remote = []
    const other = []

    jobs.forEach(job => {
      const actualLocation = (job.location || "").toLowerCase()
      const isRemote = job.remote || ["remote", "worldwide", "anywhere", "work from home"].some(x => actualLocation.includes(x))
      const isLocal = city && terms.some(x => actualLocation.includes(x))

      if (isLocal) local.push(job)
      else if (isRemote) remote.push(job)
      else other.push(job)
    })

    return { local, remote, other }
  }, [jobs, location])

  const notify = (msg) => { setToast(msg); setTimeout(()=>setToast(''),3200) }
  const refreshApps = async () => { try { setApps(await api('/applications')) } catch(e) { notify(e.message) } }
  const loadProfile = async () => { try { setProfile(await api('/profile')); setApiOnline(true) } catch(e) { setApiOnline(false) } }
  useEffect(() => { loadProfile(); refreshApps() }, [])
  const stats = useMemo(() => ({
    total: apps.length,
    applied: apps.filter(a=>a.status==='Applied').length,
    interviews: apps.filter(a=>a.status==='Interview').length,
    pending: apps.filter(a=>['Interested','Pending'].includes(a.status)).length
  }), [apps])

  async function searchJobs(e) {
    e?.preventDefault()
    setLoadingJobs(true); setJobError(''); setJobMessage('')
    try {
      const loc = location.trim()
      const data = await api(`/jobs?q=${encodeURIComponent(query)}&location=${encodeURIComponent(loc)}&mode=${encodeURIComponent(mode)}&exp=${encodeURIComponent(exp)}`)
      setJobs(data.jobs || [])
      setJobMessage(data.message || '')
      if (!data.jobs?.length) setJobError(data.error || 'No listings matched. Try a broader keyword or change filters.')
    } catch(err) { setJobs([]); setJobError(err.message) }
    finally { setLoadingJobs(false) }
  }

  async function addJob(job) {
    try {
      await api('/applications', { method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({job_title:job.title, company:job.company, location:job.location, job_url:job.url}) })
      await refreshApps(); notify('Saved to your application tracker')
    } catch(e) { notify(e.message) }
  }
  async function updateStatus(id, status) {
    try { await api(`/applications/${id}`, {method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify({status})}); await refreshApps() }
    catch(e) { notify(e.message) }
  }
  async function deleteApp(id) {
    try { await api(`/applications/${id}`, {method:'DELETE'}); await refreshApps(); notify('Tracker entry removed') }
    catch(e) { notify(e.message) }
  }
  async function saveProfile(e) {
    e.preventDefault(); setProfileSaving(true)
    try { await api('/profile', {method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(profile)}); notify('Profile saved successfully') }
    catch(e) { notify(e.message) } finally { setProfileSaving(false) }
  }
  async function runATS(e) {
    e.preventDefault()
    if (!atsFile || !jd.trim()) return notify('Upload a resume and paste a job description')
    const form = new FormData(); form.append('resume', atsFile); form.append('job_description', jd)
    setAtsLoading(true); setAts(null)
    try { setAts(await api('/ats', {method:'POST', body:form})) }
    catch(e) { notify(e.message) } finally { setAtsLoading(false) }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav?'show':''}`}>
        <div className="brand">
          <div className="brand-mark"><BriefcaseBusiness size={21}/></div>
          <div><b>careerpilot</b><small>CAREER COMPANION</small></div>
          <button className="mobile-close" onClick={()=>setMobileNav(false)}><X/></button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav>
          {nav.map(([label,Icon]) => (
            <button key={label} className={`nav-item ${page===label?'active':''}`} onClick={()=>{setPage(label);setMobileNav(false)}}>
              <Icon size={18}/><span>{label}</span>
              {label==='Applications' && apps.length>0 && <em>{apps.length}</em>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Sparkles size={17}/></div>
            <b>Ready for your next move?</b>
            <p>Small steps today can lead to big opportunities.</p>
            <button onClick={()=>setPage('Find jobs')}>Explore jobs <ArrowUpRight size={14}/></button>
          </div>
          <div className="user-mini">
            <div className="avatar">{initials(profile.name)}</div>
            <div className="user-meta"><b>{profile.name||'Your profile'}</b><small>{profile.email||'Add your details'}</small></div>
            <ChevronDown size={16}/>
          </div>
        </div>
      </aside>

      {mobileNav && <div className="scrim" onClick={()=>setMobileNav(false)} />}

      <main className="main-area">
        <header className="topbar">
          <button className="menu-btn" onClick={()=>setMobileNav(true)}><Menu/></button>
          <div className="crumb">Workspace <span>/</span> <b>{page}</b></div>
          <div className="top-actions">
            <div className={`connection ${apiOnline?'online':''}`}><i/>{apiOnline?'Backend connected':'Backend offline'}</div>
            <button className="icon-btn" title="Notifications"><Bell size={18}/></button>
            <div className="top-avatar">{initials(profile.name)}</div>
          </div>
        </header>

        <div className="page-content">
          {page==='Dashboard'   && <Dashboard profile={profile} stats={stats} apps={apps} setPage={setPage}/>}
          {page==='Find jobs'   && <JobsPage query={query} setQuery={setQuery} location={location} setLocation={setLocation} mode={mode} setMode={setMode} exp={exp} setExp={setExp} searchJobs={searchJobs} loading={loadingJobs} jobs={jobs} error={jobError} message={jobMessage} addJob={addJob}/>}
          {page==='ATS checker' && <ATSPage atsFile={atsFile} setAtsFile={setAtsFile} jd={jd} setJd={setJd} runATS={runATS} loading={atsLoading} ats={ats}/>}
          {page==='Applications'&& <ApplicationsPage apps={apps} updateStatus={updateStatus} deleteApp={deleteApp}/>}
          {page==='My profile'  && <ProfilePage profile={profile} setProfile={setProfile} saveProfile={saveProfile} saving={profileSaving}/>}
          {page==='Settings'    && <SettingsPage/>}
        </div>

        <footer className="footer">
          <span>Â© 2026 CareerPilot</span>
          <span>Built to make your next step simpler.</span>
        </footer>
      </main>

      {toast && <div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
    </div>
  )
}

function PageHeading({eyebrow,title,desc,action}) {
  return (
    <div className="page-heading">
      <div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></div>
      {action}
    </div>
  )
}

function Stat({icon:Icon,label,value,tone,hint}) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tone}`}><Icon size={19}/></div>
      <div className="stat-value">{value}</div>
      <b>{label}</b><small>{hint}</small>
    </div>
  )
}

function Status({status}) {
  return <span className={`status ${status.toLowerCase()}`}>{status}</span>
}

function Dashboard({profile,stats,apps,setPage}) {
  return (
    <>
      <PageHeading
        eyebrow="YOUR CAREER, IN ONE PLACE"
        title={`Welcome back${profile.name?' , '+profile.name.split(' ')[0]:''}!`}
        desc="A clearer path to your next opportunity starts here."
        action={<button className="primary-btn" onClick={()=>setPage('Find jobs')}><Search size={17}/> Find opportunities</button>}
      />
      <section className="hero-banner">
        <div className="hero-copy">
          <span className="hero-pill"><Sparkles size={13}/> YOUR NEXT CHAPTER STARTS HERE</span>
          <h2>Make your skills<br/>work for <i>you.</i></h2>
          <p>Discover fresher-friendly roles, sharpen your resume, and keep every application organised.</p>
          <button className="hero-btn" onClick={()=>setPage('Find jobs')}>Explore open roles <ArrowUpRight size={16}/></button>
        </div>
        <div className="hero-art">
          <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
          <div className="art-card card-back"><div className="tiny-bars"><i/><i/><i/><i/><i/></div><small>YOUR GROWTH</small></div>
          <div className="art-card card-front"><div className="art-check"><CheckCircle2 size={23}/></div><b>One step closer</b><small>Keep your momentum going</small><div className="progress-line"><i/></div></div>
          <div className="sparkle s1">âœ¦</div><div className="sparkle s2">âœ§</div>
        </div>
      </section>

      <div className="section-title">
        <div><h2>Your activity</h2><p>Keep an eye on your job search progress.</p></div>
        <span className="muted-tag">LIVE OVERVIEW</span>
      </div>
      <div className="stats-grid">
        <Stat icon={Search}       label="Saved opportunities" value={stats.total}      tone="violet" hint="Jobs in your tracker"/>
        <Stat icon={ArrowUpRight} label="Applications sent"   value={stats.applied}    tone="blue"   hint="Marked as applied"/>
        <Stat icon={Clock3}       label="In progress"         value={stats.pending}    tone="amber"  hint="Interested or pending"/>
        <Stat icon={CheckCircle2} label="Interviews"          value={stats.interviews} tone="green"  hint="Potential next steps"/>
      </div>

      <div className="dashboard-bottom">
        <div className="panel quick-panel">
          <div className="panel-head"><div><h3>Quick actions</h3><p>Pick up where you left off.</p></div><Sparkles size={19} className="soft-icon"/></div>
          <button className="quick-row" onClick={()=>setPage('Find jobs')}><div className="quick-icon blue"><Search/></div><span><b>Find fresher jobs</b><small>Live listings across five job boards</small></span><ArrowUpRight/></button>
          <button className="quick-row" onClick={()=>setPage('ATS checker')}><div className="quick-icon purple"><FileCheck2/></div><span><b>Check your ATS score</b><small>Compare your resume with a job description</small></span><ArrowUpRight/></button>
          <button className="quick-row" onClick={()=>setPage('My profile')}><div className="quick-icon green"><UserRound/></div><span><b>Complete your profile</b><small>Keep your details ready to apply</small></span><ArrowUpRight/></button>
        </div>
        <div className="panel recent-panel">
          <div className="panel-head"><div><h3>Recent applications</h3><p>Your latest saved opportunities.</p></div><button className="text-btn" onClick={()=>setPage('Applications')}>View all <ArrowUpRight size={14}/></button></div>
          {apps.length===0
            ? <div className="empty-small"><div className="empty-icon"><BriefcaseBusiness/></div><b>Your tracker is ready</b><p>Save a job from Find jobs and it will appear here.</p></div>
            : apps.slice(0,4).map(a=>(
                <div className="recent-row" key={a.id}>
                  <div className="company-avatar">{initials(a.company)}</div>
                  <div className="recent-info"><b>{a.job_title}</b><small>{a.company} Â· {a.location}</small></div>
                  <Status status={a.status}/>
                </div>
              ))
          }
        </div>
      </div>
    </>
  )
}

function JobsPage({query,setQuery,location,setLocation,mode,setMode,exp,setExp,searchJobs,loading,jobs,error,message,addJob}) {
  const groupedJobs = useMemo(() => {
    const city = (location || "").trim().toLowerCase()

    const indiaCities = [
      "hyderabad", "bangalore", "bengaluru", "pune", "mumbai",
      "chennai", "delhi", "new delhi", "noida", "gurugram",
      "gurgaon", "kolkata", "ahmedabad", "jaipur", "kochi",
      "indore", "bhopal", "chandigarh", "coimbatore", "nagpur",
      "vizag", "visakhapatnam", "guntur", "vijayawada"
    ]

    const aliases = {
      "bangalore": ["bangalore", "bengaluru"],
      "bengaluru": ["bengaluru", "bangalore"],
      "vizag": ["vizag", "visakhapatnam"],
      "visakhapatnam": ["visakhapatnam", "vizag"],
      "gurgaon": ["gurgaon", "gurugram"],
      "gurugram": ["gurugram", "gurgaon"]
    }

    const terms = aliases[city] || [city]
    const local = []
    const remote = []
    const other = []

    jobs.forEach(job => {
      const actualLocation = (job.location || "").toLowerCase()
      const isRemote = job.remote || ["remote", "worldwide", "anywhere", "work from home"].some(x => actualLocation.includes(x))

      const isLocal = city === "india"
        ? indiaCities.some(x => actualLocation.includes(x)) || actualLocation.includes("india")
        : city && terms.some(x => actualLocation.includes(x))

      if (isLocal) local.push(job)
      else if (isRemote) remote.push(job)
      else other.push(job)
    })

    return { local, remote, other }
  }, [jobs, location])

  return (
    <>
      <PageHeading eyebrow="FIND YOUR FIT" title="Find your next opportunity" desc="Real listings pulled live from Youth4work, Remotive, RemoteOK, Himalayas and Arbeitnow."/>
      <div className="search-panel">
        <form onSubmit={searchJobs}>
          <label>ROLE OR KEYWORD
            <div className="field-wrap"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="e.g. Python Developer"/></div>
          </label>
          <label>LOCATION
            <div className="field-wrap"><MapPin size={18}/><input value={location} onChange={e=>setLocation(e.target.value)} placeholder="India, Remote, Worldwide..."/></div>
          </label>
          <label>WORK MODE
            <div className="field-wrap select-wrap"><Laptop size={18}/><select value={mode} onChange={e=>setMode(e.target.value)}>{modes.map(m=><option key={m}>{m}</option>)}</select><ChevronDown size={15}/></div>
          </label>
          <label>EXPERIENCE LEVEL
            <div className="field-wrap select-wrap"><Clock3 size={18}/><select value={exp} onChange={e=>setExp(e.target.value)}>{expLevels.map(l=><option key={l}>{l}</option>)}</select><ChevronDown size={15}/></div>
          </label>
          <button className="primary-btn search-submit" disabled={loading}>
            {loading ? <RefreshCw className="spin" size={17}/> : <Search size={17}/>} Search jobs
          </button>
        </form>
        <div className="suggestion-line">
          <SlidersHorizontal size={14}/> Popular: {roles.slice(0,4).map(r=><button key={r} onClick={()=>setQuery(r)}>{r}</button>)}
        </div>
      </div>

      <div className="results-head">
        <div><h2>Matching opportunities</h2><p>{jobs.length} listings from 5 live job sources</p></div>
        <span className="source-tag"><i/> 5 LIVE SOURCES</span>
      </div>

      {message && <div className="info-banner"><AlertCircle size={16}/>{message}</div>}

      {error ? (
        <div className="empty-state">
          <div className="empty-icon"><Search/></div>
          <h3>No listings found</h3><p>{error}</p>
          <button className="outline-btn" onClick={searchJobs}><RefreshCw size={15}/> Try again</button>
        </div>
      ) : jobs.length===0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Search/></div>
          <h3>Ready when you are</h3>
          <p>Hit Search to pull live listings across five job sources.</p>
          <button className="primary-btn" onClick={searchJobs} disabled={loading}><Search size={16}/> Search opportunities</button>
        </div>
      ) : (
        [
          { title: "Jobs in Your Location", items: groupedJobs.local },
          { title: "Remote Opportunities", items: groupedJobs.remote },
          { title: "Other Locations", items: groupedJobs.other }
        ].filter(group => group.items.length > 0).map(group => (
          <section className="job-results-section" key={group.title}>
            <h2>{group.title} <span>({group.items.length})</span></h2>
            <div className="jobs-grid">
          {group.items.map(job => (
            <article className="job-card" key={job.id + job.source}>
              <div className="job-top">
                <div className="company-avatar large">{initials(job.company)}</div>
                <span className={`source-label src-${(job.source||'').toLowerCase().replace(/[^a-z]/g,'')}`}>{job.source}</span>
              </div>
              <h3>{job.title}</h3>
              <div className="company-name"><Building2 size={14}/>{job.company}</div>
              <div className="job-meta">
                <span><MapPin size={14}/>{job.location}</span>
                <span><Laptop size={14}/>{job.work_mode || (job.remote ? 'Remote' : 'Work mode not specified')}</span>
              </div>
              {job.salary && <div className="job-salary">ðŸ’° {job.salary}</div>}
              <div className="tag-row">{(job.tags||[]).slice(0,3).map(t=><span key={t}>{t}</span>)}</div>
              <div className="job-card-actions">
                <button className="outline-btn" onClick={()=>addJob(job)}><Plus size={15}/> Save job</button>
                <a className="primary-btn small-btn" href={job.url} target="_blank" rel="noreferrer">View &amp; apply <ExternalLink size={14}/></a>
              </div>
            </article>
          ))}
            </div>
          </section>
        ))
      )}
      <p className="fine-print">Listings sourced live from Youth4work, Remotive, RemoteOK, Himalayas, and Arbeitnow. Verify eligibility, location, and experience requirements on each employer's page.</p>
    </>
  )
}

function ATSPage({atsFile,setAtsFile,jd,setJd,runATS,loading,ats}) {
  return (
    <>
      <PageHeading eyebrow="RESUME OPTIMISATION" title="Make your resume stand out" desc="Compare your resume with a job description and find keyword gaps."/>
      <div className="ats-layout">
        <form className="panel ats-form" onSubmit={runATS}>
          <div className="panel-head"><div><h3>Resume comparison</h3><p>Upload a resume and paste the role requirements.</p></div><div className="mini-badge"><Sparkles size={14}/> SMART CHECK</div></div>
          <label className="form-label">YOUR RESUME</label>
          <label className="upload-zone">
            <input type="file" accept=".pdf,.docx" onChange={e=>setAtsFile(e.target.files?.[0]||null)}/>
            <div className="upload-icon"><Upload/></div>
            <b>{atsFile ? atsFile.name : 'Drop your resume here or browse'}</b>
            <small>PDF or DOCX Â· Text-based documents work best</small>
          </label>
          <div className="label-row"><label className="form-label">JOB DESCRIPTION</label><span className="optional">Required</span></div>
          <textarea className="jd-input" value={jd} onChange={e=>setJd(e.target.value)} placeholder="Paste the job description here..."/>
          <button className="primary-btn full-btn" disabled={loading}>
            {loading ? <><RefreshCw className="spin" size={17}/> Analysing resume...</> : <><Sparkles size={17}/> Check ATS compatibility</>}
          </button>
          <p className="privacy-note"><AlertCircle size={14}/> Resume is processed by your local Flask backend only.</p>
        </form>
        <div className="panel ats-result">
          <div className="panel-head"><div><h3>Analysis results</h3><p>Your keyword compatibility overview.</p></div></div>
          {!ats ? (
            <div className="result-placeholder">
              <div className="score-placeholder"><FileCheck2 size={28}/></div>
              <b>Your score will appear here</b>
              <p>Upload your resume and add a job description to see results.</p>
            </div>
          ) : (
            <>
              <div className="score-wrap">
                <div className="score-ring" style={{'--score':`${ats.score*3.6}deg`}}><div><strong>{ats.score}</strong><small>/100</small></div></div>
                <div><span className="score-caption">KEYWORD MATCH</span><h2>{ats.score>=75?'Strong starting point':ats.score>=45?'Room to improve':'Needs optimisation'}</h2><p>Based on keyword overlap with this job description.</p></div>
              </div>
              <div className="match-summary"><div><b>{ats.matched_keywords.length}</b><small>Matched keywords</small></div><div><b>{ats.missing_keywords.length}</b><small>Missing keywords</small></div></div>
              <div className="keyword-section"><h4><CheckCircle2 size={15}/> Keywords found</h4><div className="keyword-list">{ats.matched_keywords.length ? ats.matched_keywords.map(k=><span className="matched" key={k}>{k}</span>) : <small>None detected yet.</small>}</div></div>
              <div className="keyword-section"><h4><AlertCircle size={15}/> Keywords to review</h4><div className="keyword-list">{ats.missing_keywords.map(k=><span className="missing" key={k}>{k}</span>)}</div></div>
              <p className="fine-print">{ats.note}</p>
            </>
          )}
        </div>
      </div>
    </>
  )
}

function ApplicationsPage({apps,updateStatus,deleteApp}) {
  return (
    <>
      <PageHeading eyebrow="STAY ORGANISED" title="Your applications" desc="Keep track of every opportunity from first interest to final outcome."/>
      <div className="tracker-summary">
        <div><b>{apps.length}</b><span>Total tracked</span></div>
        <div><b>{apps.filter(a=>a.status==='Applied').length}</b><span>Applied</span></div>
        <div><b>{apps.filter(a=>a.status==='Interview').length}</b><span>Interviews</span></div>
        <div><b>{apps.filter(a=>a.status==='Offer').length}</b><span>Offers</span></div>
      </div>
      <div className="panel tracker-panel">
        <div className="panel-head"><div><h3>Application tracker</h3><p>Update status after you act on the employer's site.</p></div><span className="muted-tag">{apps.length} RECORDS</span></div>
        {apps.length===0 ? (
          <div className="empty-state compact"><div className="empty-icon"><BriefcaseBusiness/></div><h3>No applications tracked yet</h3><p>Save an opportunity from Find jobs to start your tracker.</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>POSITION</th><th>COMPANY / LOCATION</th><th>STATUS</th><th>DATE SAVED</th><th></th></tr></thead>
              <tbody>
                {apps.map(a => (
                  <tr key={a.id}>
                    <td><b>{a.job_title}</b>{a.job_url && <a className="table-link" href={a.job_url} target="_blank" rel="noreferrer">Open job <ExternalLink size={12}/></a>}</td>
                    <td>{a.company}<small className="table-sub">{a.location}</small></td>
                    <td><select className={`status-select ${a.status.toLowerCase()}`} value={a.status} onChange={e=>updateStatus(a.id,e.target.value)}>{statuses.map(s=><option key={s}>{s}</option>)}</select></td>
                    <td>{a.applied_on?.slice(0,10)||'â€”'}</td>
                    <td><button className="delete-btn" title="Remove entry" onClick={()=>deleteApp(a.id)}><Trash2 size={16}/></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="fine-print">Saving a job adds it as "Interested". Change to "Applied" only after submitting on the employer's site.</p>
    </>
  )
}

function ProfilePage({profile,setProfile,saveProfile,saving}) {
  const change = key => e => setProfile(p=>({...p,[key]:e.target.value}))
  return (
    <>
      <PageHeading eyebrow="YOUR DETAILS" title="My profile" desc="Keep your contact details and skills ready for job applications."/>
      <form className="panel profile-panel" onSubmit={saveProfile}>
        <div className="profile-banner">
          <div className="profile-big-avatar">{initials(profile.name)}</div>
          <div><h3>{profile.name||'Your professional profile'}</h3><p>Fresher Â· Looking for Python and IT opportunities</p></div>
        </div>
        <div className="form-grid">
          <label>Full name<input value={profile.name} onChange={change('name')} placeholder="Your name"/></label>
          <label>Email address<input type="email" value={profile.email} onChange={change('email')} placeholder="you@example.com"/></label>
          <label>Phone number<input value={profile.phone} onChange={change('phone')} placeholder="+91..."/></label>
          <label>Preferred location<input value={profile.location} onChange={change('location')} placeholder="Hyderabad, Bengaluru, Remote..."/></label>
          <label className="wide">Skills<input value={profile.skills} onChange={change('skills')} placeholder="Python, SQL, Flask, React, HTML, CSS"/></label>
          <label className="wide">Resume file name<input value={profile.resume_name} onChange={change('resume_name')} placeholder="e.g. YourName_Resume.pdf"/></label>
        </div>
        <div className="form-actions">
          <span className="fine-print">Profile is stored in your local SQLite database.</span>
          <button className="primary-btn" disabled={saving}>{saving?'Saving...':'Save profile'}</button>
        </div>
      </form>
    </>
  )
}

function SettingsPage() {
  return (
    <>
      <PageHeading eyebrow="PREFERENCES" title="Settings" desc="A few details about how CareerPilot works."/>
      <div className="panel settings-panel">
        <div className="setting-row"><div className="setting-symbol"><CheckCircle2/></div><div><b>Privacy-first</b><p>Profile and tracker data are stored locally in SQLite.</p></div><span className="setting-value">LOCAL</span></div>
        <div className="setting-row"><div className="setting-symbol"><Search/></div><div><b>Job sources</b><p>Remotive, RemoteOK, Himalayas, Arbeitnow â€” four free public APIs.</p></div><span className="setting-value">5 SOURCES</span></div>
        <div className="setting-row"><div className="setting-symbol"><FileCheck2/></div><div><b>ATS scoring</b><p>Keyword overlap estimate. Not an official ATS vendor score.</p></div><span className="setting-value">BASIC</span></div>
        <div className="setting-row"><div className="setting-symbol"><AlertCircle/></div><div><b>Application submission</b><p>Review and submit on the employer's site. No CAPTCHA or login bypass.</p></div><span className="setting-value">SAFE</span></div>
      </div>
    </>
  )
}


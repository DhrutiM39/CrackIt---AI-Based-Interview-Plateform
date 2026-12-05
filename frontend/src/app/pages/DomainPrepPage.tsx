import { useState, useEffect } from "react";
import { useAuth } from "../AuthContext";
import { C, withAlpha, Grad, Card, ChartTip, Pill, SecHead } from "../shared/uiPrimitives";
import { DOMAINS, diffColor } from "../shared/prepData";
import { ChevronRight, Check, TrendingUp, Award, BookOpen, Code2, Map, ChevronLeft, RefreshCw, Download,
  Briefcase, GraduationCap, BarChart2, Cpu, Boxes, Clock, ExternalLink,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell,
} from "recharts";
import { domainsApi,
} from "../../lib/api";

function DomainCard({ d, onSelect, onExplore, selected }: { d: typeof DOMAINS[0]; onSelect: () => void; onExplore: () => void; selected: boolean }) {
  return (
    <div onClick={onSelect} className="rounded-2xl p-5 cursor-pointer transition-all hover:scale-[1.02] flex flex-col gap-4"
      style={{
        background: selected ? `linear-gradient(135deg,${withAlpha(d.color, "18")},${withAlpha(d.color, "08")})` : C.card,
        border: selected ? `1px solid ${withAlpha(d.color, "55")}` : `1px solid ${C.border}`,
        boxShadow: selected ? `0 0 32px ${withAlpha(d.color, "18")}` : "0 4px 20px rgba(0,0,0,.25)",
      }}>
      {/* Icon + meta */}
      <div className="flex items-start justify-between">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl"
          style={{ background: `${withAlpha(d.color, "18")}`, border: `1px solid ${withAlpha(d.color, "30")}` }}>{d.icon}</div>
        <div className="text-right">
          <div className="text-xs font-semibold px-2 py-0.5 rounded-full"
            style={{ background: `${withAlpha(diffColor(d.difficulty), "15")}`, color: diffColor(d.difficulty) }}>
            {d.difficulty}
          </div>
          <div className="flex items-center gap-1 mt-1.5 justify-end text-xs" style={{ color: C.muted }}>
            <Clock size={10} /> {d.time}
          </div>
        </div>
      </div>

      <div>
        <div className="text-sm font-bold text-white mb-2">{d.name}</div>
        <div className="flex flex-wrap gap-1">
          {d.skills.slice(0, 3).map(sk => (
            <span key={sk} className="text-xs px-1.5 py-0.5 rounded-md"
              style={{ background: C.surface, color: C.muted, border: `1px solid ${C.border}` }}>{sk}</span>
          ))}
          {d.skills.length > 3 && (
            <span className="text-xs px-1.5 py-0.5 rounded-md" style={{ background: C.surface, color: C.muted }}>
              +{d.skills.length - 3}
            </span>
          )}
        </div>
      </div>

      {/* Progress */}
      <div>
        <div className="flex justify-between text-xs mb-1.5">
          <span style={{ color: C.muted }}>Market Demand</span>
          <span className="font-bold" style={{ color: C.green }}>{d.demand}%</span>
        </div>
        <div className="flex justify-between text-xs mb-1.5">
          <span style={{ color: C.muted }}>Your Progress</span>
          <span className="font-bold" style={{ color: d.color }}>{d.progress}%</span>
        </div>
        <div className="h-2 rounded-full mb-1" style={{ background: C.border }}>
          <div className="h-full rounded-full" style={{ width: `${d.progress}%`, background: d.color, boxShadow: `0 0 8px ${withAlpha(d.color, "50")}` }} />
        </div>
      </div>

      <button onClick={e => { e.stopPropagation(); onExplore(); }}
        className="w-full py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all hover:opacity-90"
        style={{ background: selected ? d.color : C.surface, border: `1px solid ${selected ? d.color : C.border}`, color: selected ? "#fff" : C.muted }}>
        <Map size={11} /> View Domain Plan
      </button>
    </div>
  );
}

function DomainDetailPanel({ d }: { d: typeof DOMAINS[0] }) {
  const roadmapKey = DOMAIN_ID_BY_NAME[d.name.toLowerCase()] || d.id;
  const { user } = useAuth();
  const resourcesStorageKey = `crackit_domain_resources_${user?.id || "guest"}_${roadmapKey}`;
  const [openedResources, setOpenedResources] = useState<string[]>(() => readOpenedDomainResources(resourcesStorageKey));
  useEffect(() => setOpenedResources(readOpenedDomainResources(resourcesStorageKey)), [resourcesStorageKey]);
  const roadmap = (DOMAIN_ROADMAP_TOPICS[roadmapKey] ?? [
    { phase: "Core Preparation", topics: d.skills.map(skill => `${skill} fundamentals and practical use`) },
    { phase: "Projects and Interview Prep", topics: ["Build a small project using the core skills", "Practice explaining design choices and tradeoffs"] },
  ]).map((phase, index, phases) => ({ ...phase, done: false, current: index === 0, weeks: getRoadmapPhaseWeeks(d.time, index, phases.length) }));
  const skillProgress = getDomainSkillResourceProgress(roadmapKey, d.skills, openedResources);

  const courses = DOMAIN_COURSES[roadmapKey] || [];

  const companies = [
    { name: "Google", openings: 42, color: C.purple },
    { name: "Meta", openings: 38, color: C.blue },
    { name: "Amazon", openings: 67, color: C.amber },
    { name: "Stripe", openings: 24, color: C.cyan },
    { name: "Flipkart", openings: 31, color: C.pink },
  ];

  const salaryData = [
    { level: "Junior", salary: 12 }, { level: "Mid", salary: 22 },
    { level: "Senior", salary: 38 }, { level: "Lead", salary: 55 },
  ];

  return (
    <div className="space-y-5">
      {/* Stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Skills Covered", value: `${d.skills.length} core`, color: d.color, icon: <Code2 size={14} /> },
          { label: "Market Demand", value: `${d.demand}%`, color: C.green, icon: <TrendingUp size={14} /> },
          { label: "Avg Salary", value: d.salary, color: C.amber, icon: <Briefcase size={14} /> },
          { label: "Plan Duration", value: d.time, color: C.purple, icon: <Clock size={14} /> },
        ].map(s => (
          <div key={s.label} className="p-3 rounded-2xl" style={{ background: `${withAlpha(s.color, "10")}`, border: `1px solid ${withAlpha(s.color, "25")}` }}>
            <div className="flex items-center gap-1.5 mb-1" style={{ color: s.color }}>{s.icon}<span className="text-xs">{s.label}</span></div>
            <div className="text-sm font-black text-white">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Roadmap Timeline */}
      <Card className="p-5">
        <SecHead icon={<Map size={16} />} title="Domain Learning Path"
          sub={`Structured ${d.time.replace(" left", "")} learning path for ${d.name}`} />
        <div className="relative">
          <div className="absolute left-4 top-2 bottom-2 w-0.5" style={{ background: C.border }} />
          <div className="space-y-4">
            {roadmap.map((r, i) => {
              const phaseResources = DOMAIN_ROADMAP_RESOURCES[roadmapKey]?.[r.phase] || [];
              return (
              <div key={r.phase} className="flex items-start gap-4 relative">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center z-10 flex-shrink-0 text-xs font-bold ${r.done ? 'text-white' : ''}`}
                  style={{
                    background: r.done ? C.green : r.current ? d.color : C.surface,
                    border: `2px solid ${r.done ? C.green : r.current ? d.color : C.border}`,
                    color: r.done ? "#fff" : r.current ? d.color : C.muted,
                  }}>
                  {r.done ? <Check size={12} /> : i + 1}
                </div>
                <div className="flex-1 pb-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-bold text-white">{r.phase}</span>
                    {r.current && <Pill label="Current" color={d.color} />}
                    <span className="text-xs ml-auto" style={{ color: C.muted }}>{r.weeks}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {r.topics.map(t => (
                      <span key={t} className="text-xs px-2 py-0.5 rounded-md"
                        style={{ background: C.surface, color: C.muted, border: `1px solid ${C.border}` }}>{t}</span>
                    ))}
                  </div>
                  {phaseResources.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {phaseResources.map(resource => (
                        <a key={resource.url} href={resource.url} target="_blank" rel="noreferrer"
                          onClick={() => setOpenedResources(saveOpenedDomainResource(resourcesStorageKey, resource.url))}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs hover:opacity-80"
                          style={{ background: `${withAlpha(d.color, "12")}`, color: d.color, border: `1px solid ${withAlpha(d.color, "25")}` }}>
                          {resource.name} <ExternalLink size={11} />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Required Skills + Courses */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Required Skills */}
        <Card className="p-5">
          <SecHead icon={<Cpu size={16} />} title="Required Skills" sub="Progress increases as you open roadmap learning resources" />
          <div className="flex flex-wrap gap-2 mb-4">
            {d.skills.map(sk => <Pill key={sk} label={sk} color={d.color} />)}
          </div>
          <div className="space-y-2.5">
            {skillProgress.map(({ skill, percent }) => {
              const pct = percent;
              return (
                <div key={skill}>
                  <div className="flex justify-between text-xs mb-1"><span style={{ color: C.muted }}>{skill}</span><span className="font-bold" style={{ color: d.color }}>{pct}%</span></div>
                  <div className="h-1.5 rounded-full" style={{ background: C.border }}>
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: d.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Courses and Certifications */}
        <Card className="p-5">
          <SecHead icon={<BookOpen size={16} />} title="Courses & Certifications" sub="Courses with certificates or badges" />
          {courses.length > 0 ? (
            <div className="space-y-3">
              {courses.map(course => (
                <a key={course.url} href={course.url} target="_blank" rel="noreferrer"
                  className="block p-3 rounded-xl transition-colors hover:opacity-80"
                  style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: `${withAlpha(d.color, "18")}`, color: d.color }}>
                      <Award size={15} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-white leading-snug">{course.name}</span>
                        <ExternalLink size={12} className="flex-shrink-0" style={{ color: C.muted }} />
                      </div>
                      <div className="text-xs mt-1.5 leading-relaxed" style={{ color: C.muted }}>{course.description}</div>
                      <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold"
                        style={{ background: `${withAlpha(d.color, "15")}`, color: d.color, border: `1px solid ${withAlpha(d.color, "30")}` }}>
                        <Award size={12} /> {course.award}
                      </div>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <p className="text-xs" style={{ color: C.muted }}>Course links for this domain will be added when available.</p>
          )}
        </Card>
      </div>

      {/* Hands-on Projects */}
      <div className="grid grid-cols-1 gap-5">
        <Card className="p-5">
          <SecHead icon={<Boxes size={16} />} title="Hands-on Projects" sub="Build to learn, build to impress" />
          <div className="space-y-2.5">
            {[
              { name: `${d.name.split(" ")[0]} Starter Boilerplate`, diff: "Beginner", time: "3 days", done: true },
              { name: "Full CRUD Application with Auth", diff: "Intermediate", time: "1 week", done: true },
              { name: "Real-time Dashboard Project", diff: "Intermediate", time: "1 week", done: false },
              { name: "Production-ready Capstone", diff: "Advanced", time: "3 weeks", done: false },
            ].map(p => (
              <div key={p.name} className="flex items-center gap-3 p-3 rounded-xl"
                style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ background: p.done ? `${withAlpha(C.green, "20")}` : C.border, border: `1px solid ${p.done ? C.green : C.border}` }}>
                  {p.done && <Check size={9} style={{ color: C.green }} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-white truncate">{p.name}</div>
                  <div className="text-xs mt-0.5" style={{ color: C.muted }}>{p.time}</div>
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                  style={{ background: `${withAlpha(diffColor(p.diff), "15")}`, color: diffColor(p.diff) }}>{p.diff}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Industry Demand + Salary + Top Companies */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Industry Demand */}
        <Card className="p-5">
          <SecHead icon={<TrendingUp size={16} />} title="Industry Demand" sub="2025 job market trend" />
          <div className="flex flex-col items-center gap-3">
            {(() => {
              const r = 38, c = Math.PI * r, d2 = (d.demand / 100) * c;
              return (
                <svg width={96} height={56} viewBox="0 0 96 56">
                  <path d="M 10 48 A 38 38 0 0 1 86 48" fill="none" stroke={C.border} strokeWidth={8} strokeLinecap="round" />
                  <path d="M 10 48 A 38 38 0 0 1 86 48" fill="none" stroke={d.color} strokeWidth={8} strokeLinecap="round"
                    strokeDasharray={`${d2} ${c - d2}`} style={{ filter: `drop-shadow(0 0 6px ${withAlpha(d.color, "80")})` }} />
                  <text x="48" y="44" textAnchor="middle" fill={C.text}
                    style={{ fontSize: 15, fontWeight: 800, fontFamily: "'Inter',sans-serif" }}>{d.demand}</text>
                </svg>
              );
            })()}
            <div className="text-xs text-center" style={{ color: C.muted }}>
              {d.demand >= 90 ? "🔥 Extremely high demand" : d.demand >= 80 ? "📈 High demand" : "📊 Moderate demand"}
            </div>
            <div className="w-full space-y-2">
              {[{ l: "Job Postings", v: d.demand }, { l: "Salary Growth", v: 78 }, { l: "Future Outlook", v: 88 }].map(m => (
                <div key={m.l}>
                  <div className="flex justify-between text-xs mb-1"><span style={{ color: C.muted }}>{m.l}</span><span style={{ color: d.color }}>{m.v}%</span></div>
                  <div className="h-1 rounded-full" style={{ background: C.border }}>
                    <div className="h-full rounded-full" style={{ width: `${m.v}%`, background: d.color }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Salary Insights */}
        <Card className="p-5">
          <SecHead icon={<BarChart2 size={16} />} title="Salary Insights" sub={d.salary + " avg range"} />
          <ResponsiveContainer width="100%" height={150}>
            <BarChart id="dp-salary-bar" data={salaryData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }} barSize={28}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
              <XAxis dataKey="level" tick={{ fill: C.muted, fontSize: 9 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: C.muted, fontSize: 9 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTip />} />
              <Bar dataKey="salary" name="LPA" radius={[5, 5, 0, 0]}>
                {salaryData.map((_, i) => <Cell key={`sal-cell-${i}`} fill={d.color} fillOpacity={0.5 + i * 0.12} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="text-xs text-center mt-1" style={{ color: C.muted }}>Salary in LPA (India market)</div>
        </Card>

        {/* Top Companies */}
        <Card className="p-5">
          <SecHead icon={<Briefcase size={16} />} title="Top Companies Hiring"
            sub={`Active ${d.name} openings`} />
          <div className="space-y-2.5">
            {companies.map(co => (
              <div key={co.name} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                  style={{ background: `${withAlpha(co.color, "20")}`, color: co.color, border: `1px solid ${withAlpha(co.color, "35")}` }}>
                  {co.name[0]}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-white">{co.name}</span>
                    <span style={{ color: C.green }}>{co.openings} open</span>
                  </div>
                  <div className="h-1 rounded-full" style={{ background: C.border }}>
                    <div className="h-full rounded-full" style={{ width: `${(co.openings / 70) * 100}%`, background: co.color }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

    </div>
  );
}

const DOMAIN_ROADMAP_TOPICS: Record<string, { phase: string; topics: string[] }[]> = {
  web: [
    { phase: "Web Foundations", topics: ["HTML semantics and accessibility", "CSS layout and responsive design", "JavaScript fundamentals and browser APIs"] },
    { phase: "Frontend Development", topics: ["React components, hooks, and state", "TypeScript for React applications", "Routing, forms, and data fetching"] },
    { phase: "Backend and Data", topics: ["Node.js and REST API design", "Databases, authentication, and authorization", "Validation, errors, and API security"] },
    { phase: "Build and Ship", topics: ["Testing frontend and backend code", "Performance and accessibility checks", "Deploy a full stack portfolio project"] },
  ],
  ai: [
    { phase: "Math and Python Foundations", topics: ["Python for data and AI", "Linear algebra, probability, and statistics", "Data preparation and exploratory analysis"] },
    { phase: "Machine Learning", topics: ["Supervised and unsupervised learning", "Model evaluation and feature engineering", "Build projects with scikit-learn"] },
    { phase: "Deep Learning and Generative AI", topics: ["Neural networks and PyTorch", "Transformers and large language models", "Prompting, fine-tuning, and evaluation"] },
    { phase: "Production AI", topics: ["Model serving and API integration", "MLOps, monitoring, and versioning", "Responsible AI and deployment project"] },
  ],
  ds: [
    { phase: "Data Foundations", topics: ["Python, notebooks, and data types", "SQL queries, joins, and aggregations", "Data cleaning and exploratory analysis"] },
    { phase: "Statistics and Analysis", topics: ["Descriptive statistics and probability", "Hypothesis testing and sampling", "Pandas transformations and feature creation"] },
    { phase: "Machine Learning", topics: ["Regression and classification", "Clustering and model evaluation", "Avoiding leakage and overfitting"] },
    { phase: "Communicate Insights", topics: ["Data visualization and dashboards", "Explain findings to stakeholders", "Complete an end-to-end analysis project"] },
  ],
  cloud: [
    { phase: "Cloud Foundations", topics: ["Cloud service models and regions", "Linux, networking, and command line", "Identity, access, and cloud security basics"] },
    { phase: "Core Cloud Services", topics: ["Compute, storage, and managed databases", "Virtual networks, DNS, and load balancing", "Choose AWS, Azure, or GCP core services"] },
    { phase: "Infrastructure and Reliability", topics: ["Docker and container fundamentals", "Infrastructure as code with Terraform", "Monitoring, backups, and cost control"] },
    { phase: "Cloud Projects", topics: ["Deploy a secure multi-tier application", "Automate builds and deployments", "Prepare architecture and troubleshooting examples"] },
  ],
  cyber: [
    { phase: "Security Foundations", topics: ["Networking, Linux, and operating system basics", "Threats, vulnerabilities, and risk", "Cryptography and identity fundamentals"] },
    { phase: "Defensive Security", topics: ["Log analysis and SIEM workflows", "Incident response and threat hunting", "Endpoint, network, and cloud protection"] },
    { phase: "Application and Offensive Security", topics: ["OWASP web security risks", "Vulnerability assessment in safe labs", "Secure coding and penetration testing methodology"] },
    { phase: "Practice and Readiness", topics: ["Build a home lab and document findings", "Security policies and compliance basics", "Incident walkthroughs and security interview practice"] },
  ],
  devops: [
    { phase: "Foundations", topics: ["Linux, shell scripting, and networking", "Git workflows and collaboration", "Build and package an application"] },
    { phase: "Automation and Containers", topics: ["CI/CD pipelines and deployment strategies", "Docker images, containers, and registries", "Infrastructure as code with Terraform or Ansible"] },
    { phase: "Orchestration and Reliability", topics: ["Kubernetes workloads and services", "Monitoring, logs, and alerting", "Secrets, access control, and reliability practices"] },
    { phase: "Delivery Project", topics: ["Automate test-to-deploy workflow", "Deploy and monitor a containerized service", "Practice incident response and rollback"] },
  ],
  mobile: [
    { phase: "Mobile Foundations", topics: ["Dart and Flutter or Kotlin and Android basics", "Layouts, navigation, and app lifecycle", "State management and reusable components"] },
    { phase: "App Features", topics: ["Connect to REST APIs and handle JSON", "Local storage and offline behavior", "Forms, notifications, and device permissions"] },
    { phase: "Quality and Polish", topics: ["Unit, widget, and UI testing", "Accessibility and responsive layouts", "Performance, security, and crash handling"] },
    { phase: "Publish a Complete App", topics: ["Build a production-ready app", "Release and store deployment basics", "Document the project and prepare a demo"] },
  ],
  test: [
    { phase: "Testing Foundations", topics: ["Testing principles, test levels, and SDLC", "Test cases, scenarios, and bug reports", "Equivalence partitioning and boundary values"] },
    { phase: "API and Automation", topics: ["HTTP and API testing with Postman", "UI automation with Selenium or Cypress", "JavaScript or Java automation fundamentals"] },
    { phase: "Reliable Test Suites", topics: ["Fixtures, selectors, and test data", "Assertions, mocks, and debugging flaky tests", "Run tests in CI and report results"] },
    { phase: "Quality in Practice", topics: ["Regression and exploratory testing", "Performance and accessibility test basics", "Create an automated test project and portfolio"] },
  ],
};

function getRoadmapPhaseWeeks(planDuration: string, phaseIndex: number, phaseCount: number) {
  const totalWeeks = Number(planDuration.match(/\d+/)?.[0] || phaseCount);
  const baseWeeks = Math.floor(totalWeeks / phaseCount);
  const extraWeeks = totalWeeks % phaseCount;
  const start = phaseIndex * baseWeeks + Math.min(phaseIndex, extraWeeks) + 1;
  const duration = baseWeeks + (phaseIndex < extraWeeks ? 1 : 0);
  const end = start + duration - 1;
  return start === end ? `Week ${start}` : `Weeks ${start}–${end}`;
}

const DOMAIN_ROADMAP_RESOURCES: Record<string, Record<string, { name: string; url: string }[]>> = {
  web: {
    "Web Foundations": [
      { name: "MDN Web Docs (HTML, CSS, JavaScript)", url: "https://developer.mozilla.org/" },
      { name: "W3C Web Accessibility Initiative (WCAG)", url: "https://www.w3.org/WAI/" },
      { name: "FreeCodeCamp HTML & CSS (YouTube)", url: "https://www.youtube.com/watch?v=mU6anWqZJcc" },
      { name: "JavaScript.info", url: "https://javascript.info/" },
    ],
    "Frontend Development": [
      { name: "React Official Documentation", url: "https://react.dev/" },
      { name: "TypeScript Documentation", url: "https://www.typescriptlang.org/docs/" },
      { name: "React Course by CodeWithHarry", url: "https://www.youtube.com/playlist?list=PLu0W_9lII9agx66oZnT6Iyhx5BS--h64z" },
      { name: "React Router Docs", url: "https://reactrouter.com/" },
    ],
    "Backend and Data": [
      { name: "Node.js Official Docs", url: "https://nodejs.org/en/docs/" },
      { name: "Express.js Documentation", url: "https://expressjs.com/" },
      { name: "GeeksforGeeks Node.js Tutorial", url: "https://www.geeksforgeeks.org/nodejs/" },
      { name: "JWT Auth & API Security Guide", url: "https://jwt.io/introduction" },
    ],
    "Build and Ship": [
      { name: "Jest Testing Framework Docs", url: "https://jestjs.io/" },
      { name: "Vercel Deployment Docs", url: "https://vercel.com/docs" },
      { name: "Lighthouse Performance Guide", url: "https://web.dev/explore/fast" },
    ],
  },
  ai: {
    "Math and Python Foundations": [
      { name: "Khan Academy Linear Algebra & Statistics", url: "https://www.khanacademy.org/math/linear-algebra" },
      { name: "Python Official Tutorial", url: "https://docs.python.org/3/tutorial/" },
      { name: "GeeksforGeeks Python Programming", url: "https://www.geeksforgeeks.org/python-programming-language/" },
    ],
    "Machine Learning": [
      { name: "Scikit-Learn Official User Guide", url: "https://scikit-learn.org/stable/user_guide.html" },
      { name: "StatQuest with Josh Starmer", url: "https://www.youtube.com/c/joshstarmer" },
      { name: "GeeksforGeeks Machine Learning Tutorial", url: "https://www.geeksforgeeks.org/machine-learning/" },
    ],
    "Deep Learning and Generative AI": [
      { name: "PyTorch Official Tutorials", url: "https://pytorch.org/tutorials/" },
      { name: "Hugging Face Course", url: "https://huggingface.co/learn/nlp-course/" },
      { name: "Andrej Karpathy Neural Networks", url: "https://www.youtube.com/playlist?list=PLAqhIrjkxbuWI23v9cThsA9GvCAUhRvKZ" },
    ],
    "Production AI": [
      { name: "FastAPI Docs (Model Serving)", url: "https://fastapi.tiangolo.com/" },
      { name: "Made With ML (MLOps Guide)", url: "https://madewithml.com/" },
      { name: "MLflow Documentation", url: "https://mlflow.org/docs/latest/index.html" },
    ],
  },
  ds: {
    "Data Foundations": [
      { name: "SQL Tutorial (Mode Analytics)", url: "https://mode.com/sql-tutorial/" },
      { name: "GeeksforGeeks SQL Tutorial", url: "https://www.geeksforgeeks.org/sql-tutorial/" },
      { name: "Jupyter Notebook Documentation", url: "https://docs.jupyter.org/" },
    ],
    "Statistics and Analysis": [
      { name: "Pandas Official Documentation", url: "https://pandas.pydata.org/docs/" },
      { name: "GeeksforGeeks Pandas Tutorial", url: "https://www.geeksforgeeks.org/pandas-tutorial/" },
      { name: "Seeing Theory (Probability & Statistics)", url: "https://seeing-theory.brown.edu/" },
    ],
    "Machine Learning": [
      { name: "Google Machine Learning Crash Course", url: "https://developers.google.com/machine-learning/crash-course" },
      { name: "Kaggle Learn Tutorials", url: "https://www.kaggle.com/learn" },
    ],
    "Communicate Insights": [
      { name: "Tableau Official Training Videos", url: "https://www.tableau.com/learn/training" },
      { name: "Power BI Documentation", url: "https://learn.microsoft.com/en-us/power-bi/" },
      { name: "Matplotlib & Seaborn Tutorials", url: "https://seaborn.pydata.org/tutorial.html" },
    ],
  },
  cloud: {
    "Cloud Foundations": [
      { name: "Linux Journey", url: "https://linuxjourney.com/" },
      { name: "NetworkChuck Linux for Beginners", url: "https://www.youtube.com/playlist?list=PLIhvCqJh23403ubIInY2TIs_r4Yj_3zUq" },
      { name: "AWS Cloud Practitioner Essentials", url: "https://aws.amazon.com/training/digital/aws-cloud-practitioner-essentials/" },
    ],
    "Core Cloud Services": [
      { name: "AWS Documentation", url: "https://docs.aws.amazon.com/" },
      { name: "Microsoft Learn Azure Fundamentals", url: "https://learn.microsoft.com/en-us/training/azure/" },
      { name: "Google Cloud Free Fundamentals", url: "https://cloud.google.com/training/free-training" },
    ],
    "Infrastructure and Reliability": [
      { name: "Docker Getting Started Guide", url: "https://docs.docker.com/get-started/" },
      { name: "Terraform Tutorials (HashiCorp)", url: "https://developer.hashicorp.com/terraform/tutorials" },
    ],
    "Cloud Projects": [
      { name: "AWS Cloud Quest", url: "https://aws.amazon.com/training/digital/aws-cloud-quest/" },
      { name: "GitHub AWS Projects Repository", url: "https://github.com/aws-samples" },
    ],
  },
  cyber: {
    "Security Foundations": [
      { name: "Professor Messer Security+ Course", url: "https://www.youtube.com/playlist?list=PLG49S3ogoTpq4pbeY1ipI_49CjSN2Bf4X" },
      { name: "Cybrary Free Security Fundamentals", url: "https://www.cybrary.it/" },
    ],
    "Defensive Security": [
      { name: "TryHackMe Blue Teaming Rooms", url: "https://tryhackme.com/" },
      { name: "Splunk Training & Documentation", url: "https://docs.splunk.com/" },
    ],
    "Application and Offensive Security": [
      { name: "OWASP Top 10", url: "https://owasp.org/www-project-top-ten/" },
      { name: "PortSwigger Web Security Academy", url: "https://portswigger.net/web-security" },
      { name: "Hack The Box", url: "https://www.hackthebox.com/" },
    ],
    "Practice and Readiness": [
      { name: "Cybersecurity Home Lab Guide", url: "https://github.com/clarkmaster/HomeLab-CyberSecurity" },
      { name: "NIST Cybersecurity Framework", url: "https://www.nist.gov/cyberframework" },
    ],
  },
  devops: {
    "Foundations": [
      { name: "Git Official Documentation & Book", url: "https://git-scm.com/doc" },
      { name: "Bash Scripting Guide", url: "https://www.geeksforgeeks.org/bash-scripting-introduction/" },
    ],
    "Automation and Containers": [
      { name: "GitHub Actions Documentation", url: "https://docs.github.com/en/actions" },
      { name: "Docker Docs", url: "https://docs.docker.com/" },
      { name: "Ansible Official Documentation", url: "https://docs.ansible.com/" },
    ],
    "Orchestration and Reliability": [
      { name: "Kubernetes Basics Tutorial", url: "https://kubernetes.io/docs/tutorials/kubernetes-basics/" },
      { name: "Prometheus Overview", url: "https://prometheus.io/docs/introduction/overview/" },
    ],
    "Delivery Project": [
      { name: "DevOps Roadmap & Projects", url: "https://roadmap.sh/devops" },
      { name: "Kunal Kushwaha DevOps Course", url: "https://www.youtube.com/playlist?list=PL9gnSGHSqcnqfNFIvichI8248550426pC" },
    ],
  },
  mobile: {
    "Mobile Foundations": [
      { name: "Flutter Official Documentation", url: "https://docs.flutter.dev/" },
      { name: "Android Basics with Kotlin", url: "https://developer.android.com/courses/android-basics-kotlin/course" },
      { name: "Flutter Course by CodeWithHarry", url: "https://www.youtube.com/playlist?list=PLu0W_9lII9agpFUAlPxcJ--9d2kG7C3C5" },
    ],
    "App Features": [
      { name: "Flutter REST API Integration", url: "https://docs.flutter.dev/cookbook/networking/fetch-data" },
      { name: "Sqflite Local Storage Docs", url: "https://pub.dev/packages/sqflite" },
    ],
    "Quality and Polish": [
      { name: "Testing Flutter Apps Guide", url: "https://docs.flutter.dev/testing/overview" },
      { name: "Android App Performance Guide", url: "https://developer.android.com/topic/performance" },
    ],
    "Publish a Complete App": [
      { name: "Google Play Console Publishing Guide", url: "https://support.google.com/googleplay/android-developer/answer/9859152" },
      { name: "Apple App Store Publishing Guide", url: "https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases" },
    ],
  },
  test: {
    "Testing Foundations": [
      { name: "ISTQB Foundation Level Syllabus", url: "https://www.istqb.org/certifications/certified-tester-foundation-level" },
      { name: "GeeksforGeeks Software Testing Tutorial", url: "https://www.geeksforgeeks.org/software-testing/" },
    ],
    "API and Automation": [
      { name: "Postman Learning Center", url: "https://learning.postman.com/docs/getting-started/introduction/" },
      { name: "Cypress Official Documentation", url: "https://docs.cypress.io/" },
      { name: "Selenium Official Documentation", url: "https://www.selenium.dev/documentation/" },
    ],
    "Reliable Test Suites": [
      { name: "Playwright Docs", url: "https://playwright.dev/" },
      { name: "GitHub Actions Testing Guide", url: "https://docs.github.com/en/actions/use-cases-and-examples/building-and-testing" },
    ],
    "Quality in Practice": [
      { name: "Ministry of Testing Resources", url: "https://www.ministryoftesting.com/" },
      { name: "Software Testing Help Tutorials", url: "https://www.softwaretestinghelp.com/" },
    ],
  },
};

const DOMAIN_COURSES: Record<string, { name: string; description: string; url: string; award: string }[]> = {
  web: [
    { name: "freeCodeCamp — Responsive Web Design Certificate", description: "HTML, CSS, responsive design, and accessibility.", url: "https://www.freecodecamp.org/learn/2022/responsive-web-design/", award: "Free certificate" },
    { name: "University of Helsinki — Full Stack Open", description: "React, Node.js, Express, REST APIs, GraphQL, testing, and TypeScript.", url: "https://fullstackopen.com/en/", award: "Course completion" },
    { name: "freeCodeCamp — JavaScript Algorithms and Data Structures", description: "JavaScript fundamentals, DOM, and browser APIs.", url: "https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures-v8/", award: "Free certificate" },
  ],
  ai: [
    { name: "Kaggle Learn — Python, ML & Intro to Deep Learning", description: "Short courses covering Python, Pandas, Scikit-learn, neural networks, and feature engineering.", url: "https://www.kaggle.com/learn", award: "Free certificates" },
    { name: "Elements of AI — University of Helsinki", description: "AI basics, linear algebra, probability, and AI ethics.", url: "https://www.elementsofai.com/", award: "Course completion" },
    { name: "Google — Introduction to Generative AI", description: "Generative AI, large language models, and prompt engineering.", url: "https://www.cloudskillsboost.google/course_templates/5363", award: "Course completion" },
  ],
  ds: [
    { name: "Cognitive Class (IBM) — Data Science Foundations", description: "Python, SQL, Pandas, and data visualization.", url: "https://cognitiveclass.ai/courses/data-science-first-step", award: "Free badge / certificate" },
    { name: "Kaggle Learn — Data Visualization & SQL", description: "SQL queries, joins, aggregations, and Seaborn/Matplotlib visualization.", url: "https://www.kaggle.com/learn/intro-to-sql", award: "Free course certificate" },
    { name: "Simplilearn SkillUp — Data Science with Python", description: "Data cleaning, statistics, and hypothesis testing.", url: "https://www.simplilearn.com/free-data-science-course-skillup", award: "Free certificate" },
  ],
  cloud: [
    { name: "AWS Educate — Getting Started with Cloud & Compute", description: "Cloud foundations, compute, storage, and AWS core services.", url: "https://aws.amazon.com/education/awseducate/", award: "Free badge" },
    { name: "Cisco Networking Academy — NDG Linux Unhatched & Essentials", description: "Linux command line skills used in cloud and DevOps.", url: "https://www.netacad.com/courses/os-it/ndg-linux-unhatched", award: "Free certificate" },
    { name: "Microsoft Learn — Azure Fundamentals (AZ-900)", description: "Cloud concepts, managed databases, virtual networks, and identity and access.", url: "https://learn.microsoft.com/en-us/training/paths/azure-fundamentals-describe-cloud-concepts/", award: "Free learning modules" },
  ],
  cyber: [
    { name: "Cisco Networking Academy — Introduction to Cybersecurity & Essentials", description: "Networking, risk, threats, cryptography, and defense basics.", url: "https://www.netacad.com/courses/cybersecurity/introduction-cybersecurity", award: "Free certificate" },
    { name: "University of Helsinki — Cyber Security Base", description: "OWASP risks, web security, vulnerability assessment, and safe labs.", url: "https://cybersecuritybase.mooc.fi/", award: "Course completion" },
    { name: "TryHackMe — Pre-Security Path", description: "Hands-on security fundamentals, Linux, and networking.", url: "https://tryhackme.com/path/outline/pre-security", award: "Path completion" },
  ],
  devops: [
    { name: "GitHub Skills — GitHub Actions & Workflows", description: "Practical CI/CD pipelines and Git workflows.", url: "https://skills.github.com/", award: "Free course completion" },
    { name: "Simplilearn SkillUp — DevOps Basics & Docker Foundations", description: "Linux, shell scripting, Docker containers, and automation.", url: "https://www.simplilearn.com/free-devops-course-skillup", award: "Free courses" },
    { name: "KodeKloud — Free DevOps Courses", description: "Practical labs for Docker, Kubernetes, and Linux automation.", url: "https://kodekloud.com/p/free-courses", award: "Free course completion" },
  ],
  mobile: [
    { name: "Google Developers — Android Basics in Kotlin", description: "Layouts, navigation, lifecycle, state management, and API connectivity.", url: "https://developer.android.com/courses/android-basics-kotlin/course", award: "Official badges" },
    { name: "Flutter & Dart Official Free Training", description: "App architecture, UI, and local storage through hands-on tutorials.", url: "https://docs.flutter.dev/get-started/codelabs", award: "Course completion" },
    { name: "Great Learning — Flutter for Beginners", description: "Mobile foundations and responsive layouts.", url: "https://www.mygreatlearning.com/academy/learn-for-free/courses/flutter-for-beginners", award: "Free certificate" },
  ],
  test: [
    { name: "Postman API Fundamentals Student Expert", description: "HTTP, REST APIs, and API testing.", url: "https://www.postman.com/company/student-community/student-expert/", award: "Free certificate / badge" },
    { name: "freeCodeCamp — Quality Assurance / Test Automation", description: "Chai, Mocha, API testing, and automated test suites.", url: "https://www.freecodecamp.org/learn/quality-assurance/", award: "Free certificate" },
    { name: "Test Automation University (TAU)", description: "Selenium, Cypress, Playwright, and Python/JavaScript automation courses.", url: "https://testautomationu.applitools.com/", award: "Free course certificates" },
  ],
};

const DOMAIN_ID_BY_NAME: Record<string, string> = {
  "web development": "web", "frontend development": "web", "backend development": "web", "full stack development": "web",
  "ai / machine learning": "ai", "ai & machine learning": "ai", "data science": "ds",
  "cloud computing": "cloud", "cybersecurity": "cyber", "cyber security": "cyber",
  "devops": "devops", "mobile app development": "mobile", "software testing": "test",
};

const DOMAIN_RESOURCE_SKILLS: Record<string, Record<string, string[]>> = {
  web: {
    "Web Foundations": ["HTML", "CSS", "HTML", "JavaScript"],
    "Frontend Development": ["React", "TypeScript", "React", "React"],
    "Backend and Data": ["Node.js", "Node.js", "Node.js", "REST APIs"],
    "Build and Ship": ["Testing", "Deployment", "Performance"],
  },
  ai: {
    "Math and Python Foundations": ["Statistics", "Python", "Python"],
    "Machine Learning": ["scikit-learn", "scikit-learn", "scikit-learn"],
    "Deep Learning and Generative AI": ["PyTorch", "Transformers", "Transformers"],
    "Production AI": ["Model Deployment", "MLOps", "MLOps"],
  },
  ds: {
    "Data Foundations": ["SQL", "SQL", "Jupyter"],
    "Statistics and Analysis": ["Pandas", "Pandas", "Statistics"],
    "Machine Learning": ["Machine Learning", "Machine Learning"],
    "Communicate Insights": ["Data Visualization", "Power BI", "Data Visualization"],
  },
  cloud: {
    "Cloud Foundations": ["Linux", "Networking", "AWS"],
    "Core Cloud Services": ["AWS", "Azure", "Google Cloud"],
    "Infrastructure and Reliability": ["Docker", "Terraform"],
    "Cloud Projects": ["AWS", "Google Cloud"],
  },
  cyber: {
    "Security Foundations": ["Security Foundations", "Security Foundations"],
    "Defensive Security": ["SIEM", "SIEM"],
    "Application and Offensive Security": ["OWASP", "Penetration Testing", "Penetration Testing"],
    "Practice and Readiness": ["Penetration Testing", "NIST Framework"],
  },
  devops: {
    "Foundations": ["Git", "Bash"],
    "Automation and Containers": ["CI/CD", "Docker", "Ansible"],
    "Orchestration and Reliability": ["Kubernetes", "Monitoring"],
    "Delivery Project": ["CI/CD", "Kubernetes"],
  },
  mobile: {
    "Mobile Foundations": ["Flutter", "Kotlin", "Flutter"],
    "App Features": ["REST APIs", "Local Storage"],
    "Quality and Polish": ["Testing", "Performance"],
    "Publish a Complete App": ["App Publishing", "App Publishing"],
  },
  test: {
    "Testing Foundations": ["Testing Fundamentals", "Testing Fundamentals"],
    "API and Automation": ["Postman", "Cypress", "Selenium"],
    "Reliable Test Suites": ["Playwright", "CI/CD"],
    "Quality in Practice": ["Quality Practices", "Quality Practices"],
  },
};

function readOpenedDomainResources(storageKey: string): string[] {
  try {
    const saved = localStorage.getItem(storageKey);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  } catch {
    return [];
  }
}

function saveOpenedDomainResource(storageKey: string, resourceUrl: string): string[] {
  const opened = readOpenedDomainResources(storageKey);
  if (!opened.includes(resourceUrl)) {
    opened.push(resourceUrl);
    try {
      localStorage.setItem(storageKey, JSON.stringify(opened));
    } catch {
      // Keep the current session usable when browser storage is unavailable.
    }
  }
  return opened;
}

function getDomainSkillResourceProgress(domainKey: string, skills: string[], openedResources: string[]) {
  const totals: Record<string, number> = {};
  const opened: Record<string, number> = {};
  Object.entries(DOMAIN_ROADMAP_RESOURCES[domainKey] || {}).forEach(([phase, resources]) => {
    resources.forEach((resource, index) => {
      const assignedSkill = DOMAIN_RESOURCE_SKILLS[domainKey]?.[phase]?.[index] || skills[index % Math.max(skills.length, 1)];
      if (!assignedSkill || !skills.includes(assignedSkill)) return;
      totals[assignedSkill] = (totals[assignedSkill] || 0) + 1;
      if (openedResources.includes(resource.url)) opened[assignedSkill] = (opened[assignedSkill] || 0) + 1;
    });
  });

  return skills.map(skill => ({
    skill,
    percent: totals[skill] ? Math.round(((opened[skill] || 0) / totals[skill]) * 100) : 0,
  }));
}

function DomainLearningPathPage({ d, onBack }: { d: typeof DOMAINS[0]; onBack: () => void }) {
  const roadmapKey = DOMAIN_ID_BY_NAME[d.name.toLowerCase()] || d.id;
  const phases = DOMAIN_ROADMAP_TOPICS[roadmapKey] ?? [{ phase: "Core Preparation", topics: d.skills.map(skill => `${skill} fundamentals and practical use`) }, { phase: "Projects and Interview Prep", topics: ["Build a small project using the core skills", "Practice explaining design choices and tradeoffs"] }];
  const { user } = useAuth();
  const resourcesStorageKey = `crackit_domain_resources_${user?.id || "guest"}_${roadmapKey}`;
  const [, setOpenedResources] = useState<string[]>(() => readOpenedDomainResources(resourcesStorageKey));
  useEffect(() => setOpenedResources(readOpenedDomainResources(resourcesStorageKey)), [resourcesStorageKey]);

  const trackResource = (url: string) => setOpenedResources(saveOpenedDomainResource(resourcesStorageKey, url));
  return (
    <div className="flex-1 overflow-y-auto p-6" style={{ scrollbarWidth: "none" }}>
      <button onClick={onBack} className="flex items-center gap-2 text-sm mb-6" style={{ color: C.muted }}>
        <ChevronLeft size={16} /> Back to Domain Prep
      </button>
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl" style={{ background: `${withAlpha(d.color, "18")}`, color: d.color }}>
          {d.icon}
        </div>
        <h1 className="text-xl font-bold text-white">{d.name} Learning Path</h1>
      </div>
      <p className="text-sm mb-6 ml-[52px]" style={{ color: C.muted }}>
        Follow the phases in order, use the linked resources, and build the skills as you go. Estimated duration: {d.time}.
      </p>
      <div className="max-w-3xl space-y-4">
        {phases.map((phase, index) => {
          const resources = DOMAIN_ROADMAP_RESOURCES[roadmapKey]?.[phase.phase] ?? [];
          return <Card key={phase.phase} className="p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: `${withAlpha(d.color, "18")}`, color: d.color }}>
                {index + 1}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-sm font-bold text-white">{phase.phase}</h2>
                <p className="text-xs mt-1" style={{ color: C.muted }}>{getRoadmapPhaseWeeks(d.time, index, phases.length)}</p>
              </div>
            </div>
            <ul className="space-y-3 ml-1">
              {phase.topics.map(topic => (
                <li key={topic} className="flex items-start gap-2.5 text-xs leading-relaxed" style={{ color: C.muted }}>
                  <ChevronRight size={14} className="mt-0.5 flex-shrink-0" style={{ color: d.color }} />
                  {topic}
                </li>
              ))}
            </ul>
            {resources.length > 0 && (
              <div className="mt-5 pt-4" style={{ borderTop: `1px solid ${C.border}` }}>
                <div className="text-xs font-semibold text-white mb-2">Learning Resources</div>
                <div className="flex flex-wrap gap-2">
                  {resources.map(resource => (
                    <a key={resource.url} href={resource.url} target="_blank" rel="noreferrer"
                      onClick={() => trackResource(resource.url)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors hover:opacity-80"
                      style={{ background: `${withAlpha(d.color, "12")}`, color: d.color, border: `1px solid ${withAlpha(d.color, "25")}` }}>
                      {resource.name} <ExternalLink size={11} />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </Card>
        })}
      </div>
    </div>
  );
}

function DomainPrepPage() {
  const [domainsList, setDomainsList] = useState<any[]>(DOMAINS);
  const [selected, setSelected] = useState("web");
  const [roadmapDomainId, setRoadmapDomainId] = useState<string | null>(null);
  const [domainPromptId, setDomainPromptId] = useState<string | null>(null);
  const [exploreSaving, setExploreSaving] = useState(false);
  const [exploreError, setExploreError] = useState("");
  const [domainsError, setDomainsError] = useState<string | null>(null);

  useEffect(() => {
    domainsApi.getAll().then(res => {
      if (res && res.length > 0) {
        const mapped = res.map((d: any, i: number) => {
          const name = String(d.domain_name || "");
          const domainKey = DOMAIN_ID_BY_NAME[name.toLowerCase()];
          const localDomain = DOMAINS.find(item => item.id === domainKey);
          return ({
          id: String(d.id),
          name,
          icon: d.icon || ["🌐","🤖","📊","☁️","🔒","⚙️","📱","🧪"][i % 8],
          color: localDomain?.color || [C.purple, C.cyan, C.green, C.blue, C.red, C.amber, C.pink, C.teal][i % 8],
          progress: Number(d.progress) || 0,
          difficulty: localDomain?.difficulty || "Intermediate",
          time: localDomain?.time || "10 week plan",
          skills: localDomain?.skills || ["Core Skills"],
          demand: localDomain?.demand || 0,
          salary: "₹15–35 LPA",
          });
        });
        setDomainsList(mapped);
        setSelected(mapped[0].id);
        setDomainsError(null);
      }
    }).catch((err: unknown) => {
      setDomainsError(err instanceof Error ? err.message : "Failed to load domains from backend.");
    });
  }, []);

  const dom = domainsList.find(d => d.id === selected) || domainsList[0];
  const roadmapDomain = domainsList.find(d => d.id === roadmapDomainId);
  const promptDomain = domainsList.find(d => d.id === domainPromptId);
  const domainsStarted = domainsList.filter(d => Number(d.progress) > 0).length;
  const skillsInProgress = domainsList
    .filter(d => Number(d.progress) > 0)
    .reduce((total, d) => total + (d.skills?.length || 0), 0);
  const activeDomains = domainsList.filter(d => Number(d.progress) > 0);
  const averageDomainProgress = activeDomains.length
    ? Math.round(activeDomains.reduce((total, d) => total + Number(d.progress || 0), 0) / activeDomains.length)
    : 0;

  const askToExploreDomain = (id: string) => {
    setSelected(id);
    setDomainPromptId(id);
  };

  if (roadmapDomain) {
    return <DomainLearningPathPage d={roadmapDomain} onBack={() => setRoadmapDomainId(null)} />;
  }

  const handleExploreDomain = async () => {
    if (!promptDomain || exploreSaving) return;
    setExploreSaving(true);
    setExploreError("");
    try {
      const result = await domainsApi.markExplored(promptDomain.id);
      const progress = Number(result?.progress) || 5;
      setDomainsList(previous => previous.map(domain =>
        domain.id === promptDomain.id ? { ...domain, progress } : domain
      ));
      setRoadmapDomainId(promptDomain.id);
      setDomainPromptId(null);
    } catch {
      setExploreError("Could not save your domain progress. Please try again.");
    } finally {
      setExploreSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      {domainsError && (
        <div className="mx-6 mt-4 p-3 rounded-xl text-xs" style={{ background: "rgba(201,107,104,.12)", border: "1px solid rgba(201,107,104,.3)", color: C.red }}>
          {domainsError}
        </div>
      )}
      {promptDomain && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(13,23,36,0.88)", backdropFilter: "blur(10px)" }}>
          <div className="w-full max-w-md rounded-2xl p-6"
            style={{ background: C.card, border: `1px solid ${withAlpha(promptDomain.color, "45")}`, boxShadow: "0 32px 80px rgba(0,0,0,.6)" }}>
            <div className="w-12 h-12 rounded-xl flex items-center justify-center text-xl mb-4"
              style={{ background: `${withAlpha(promptDomain.color, "18")}`, color: promptDomain.color }}>
              {promptDomain.icon}
            </div>
            <h2 className="text-lg font-bold text-white mb-2">Interested in {promptDomain.name}?</h2>
            <p className="text-sm mb-6" style={{ color: C.muted }}>
              Explore this domain to see the skills and preparation topics in its roadmap.
            </p>
            {exploreError && <p className="text-xs mb-4" style={{ color: C.red }}>{exploreError}</p>}
            <div className="flex gap-3">
              <button onClick={() => { setDomainPromptId(null); setExploreError(""); }}
                disabled={exploreSaving}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
                Maybe later
              </button>
              <button onClick={handleExploreDomain} disabled={exploreSaving}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-60"
                style={{ background: promptDomain.color }}>
                {exploreSaving ? <RefreshCw size={14} className="animate-spin" /> : <Map size={14} />}
                {exploreSaving ? "Saving..." : "View Domain Plan"}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="p-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(168,85,247,.14)", color: C.purple }}>
                <GraduationCap size={18} />
              </div>
              <h1 className="text-xl font-bold text-white">Domain-wise Preparation</h1>
            </div>
            <p className="text-sm ml-12" style={{ color: C.muted }}>
              Prepare for your target career domain with <Grad>personalized AI learning paths</Grad>.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium"
              style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
              <Download size={14} /> Export Plan
            </button>
            <button className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
              style={{ background: C.grad }}>
              <Map size={14} /> View My Domain Plan
            </button>
          </div>
        </div>

        {/* Domain summary stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Domains Started", value: `${domainsStarted}/${domainsList.length}`, icon: <Boxes size={16} />, color: C.purple },
            { label: "Skills In Started Domains", value: `${skillsInProgress}`, icon: <Code2 size={16} />, color: C.cyan },
            { label: "Certifications Earned", value: "0", icon: <Award size={16} />, color: C.amber },
            { label: "Average Domain Progress", value: `${averageDomainProgress}%`, icon: <TrendingUp size={16} />, color: C.green },
          ].map(s => (
            <Card key={s.label} className="p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: `${withAlpha(s.color, "18")}`, color: s.color }}>{s.icon}</div>
              <div>
                <div className="text-lg font-black text-white">{s.value}</div>
                <div className="text-xs" style={{ color: C.muted }}>{s.label}</div>
              </div>
            </Card>
          ))}
        </div>

        {/* Domain cards grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-6">
          {domainsList.map(d => (
            <DomainCard key={d.id} d={d} selected={selected === d.id}
              onSelect={() => askToExploreDomain(d.id)} onExplore={() => askToExploreDomain(d.id)} />
          ))}
        </div>

        {/* Selected domain header */}
        {dom && Number(dom.progress) > 0 && (
          <>
            <div className="flex items-center gap-3 mb-5 p-4 rounded-2xl"
              style={{ background: `${withAlpha(dom.color, "10")}`, border: `1px solid ${withAlpha(dom.color, "35")}` }}>
              <span className="text-2xl">{dom.icon}</span>
              <div>
                <div className="text-sm font-bold text-white">{dom.name} — Detailed Learning Path</div>
                <div className="text-xs" style={{ color: C.muted }}>
                  {dom.progress}% complete · {dom.time} to finish · {dom.skills.length} core skills
                </div>
              </div>
              <div className="ml-auto flex gap-2">
                <Pill label={dom.difficulty} color={diffColor(dom.difficulty)} />
                <Pill label={dom.salary} color={C.green} />
              </div>
            </div>
            <DomainDetailPanel d={dom} />
          </>
        )}
      </div>
    </div>
  );
}

// ═══
// PAGE 3: AI MOCK INTERVIEW
// ═══


export default DomainPrepPage;

import { C } from "./uiPrimitives";

const SUBJECTS = [
  {
    id: "dsa", name: "Data Structures & Algorithms", icon: "DSA", color: C.purple,
    progress: 0, difficulty: "Hard", total: 120, done: 0, streak: 0,
    tags: ["Arrays", "Trees", "Graphs", "DP"],
    description: "Master the foundation of every technical interview — arrays, trees, graphs, DP and more.",
    ytLink: "https://www.youtube.com/playlist?list=PLDzeHZWIZsTryvtXdMr6rPh4IDexB5NIA",
  },
  {
    id: "dbms", name: "DBMS", icon: "DB", color: C.cyan,
    progress: 0, difficulty: "Medium", total: 80, done: 0, streak: 0,
    tags: ["Normalization", "Transactions", "Indexing"],
    description: "Understand relational databases, SQL, normalization and transaction management.",
    ytLink: "https://www.youtube.com/playlist?list=PLxCzCOWd7aiFAN6I8CuViBuCdJgiOkT2Y",
  },
  {
    id: "os", name: "Operating Systems", icon: "OS", color: C.green,
    progress: 0, difficulty: "Hard", total: 95, done: 0, streak: 0,
    tags: ["Processes", "Memory", "Scheduling"],
    description: "Deep dive into process management, memory, scheduling and OS internals.",
    ytLink: "https://www.youtube.com/playlist?list=PLxCzCOWd7aiGz9donHRrE9I3Mwn6XdP8p",
  },
  {
    id: "cn", name: "Computer Networks", icon: "NET", color: C.amber,
    progress: 0, difficulty: "Medium", total: 75, done: 0, streak: 0,
    tags: ["OSI Model", "TCP/IP", "DNS"],
    description: "Learn networking from OSI layers to TCP/IP protocols and web security.",
    ytLink: "https://www.youtube.com/playlist?list=PLxCzCOWd7aiGFBD2-2joCpWOLUrDLvVV_",
  },
  {
    id: "oop", name: "Object-Oriented Programming", icon: "OOP", color: C.indigo,
    progress: 0, difficulty: "Easy", total: 60, done: 0, streak: 0,
    tags: ["Polymorphism", "Inheritance", "SOLID"],
    description: "Grasp OOP pillars, design patterns and SOLID principles used in real systems.",
    ytLink: "https://www.youtube.com/playlist?list=PLu0W_9lII9ahfRrhFcoB-4lpp9YaBmdCP",
  },
  {
    id: "sql", name: "SQL", icon: "SQL", color: C.teal,
    progress: 0, difficulty: "Medium", total: 70, done: 0, streak: 0,
    tags: ["Joins", "Aggregations", "Indexes"],
    description: "Write efficient SQL queries covering joins, aggregations and query optimization.",
    ytLink: "https://www.youtube.com/watch?v=KKgN_w71x3E&list=PLjVLYmrlmjGeyCPgdHL2vWmEGKxcpsC0E",
  },
  {
    id: "apt", name: "Aptitude", icon: "APT", color: C.pink,
    progress: 0, difficulty: "Easy", total: 100, done: 0, streak: 0,
    tags: ["Quant", "Logical", "Verbal"],
    description: "Sharpen your quantitative, logical and verbal reasoning for campus placements.",
    ytLink: "https://www.youtube.com/playlist?list=PLpyc33gOcbVA4qXMoQ5vmhefTruk5t9lt",
  },
  {
    id: "hr", name: "HR Interview", icon: "HR", color: C.amber,
    progress: 0, difficulty: "Easy", total: 50, done: 0, streak: 0,
    tags: ["STAR Method", "Behavioral", "Situational"],
    description: "Prepare for behavioural interviews using STAR method and situational responses.",
    ytLink: "https://www.youtube.com/results?search_query=TCS+HR+interview+questions+freshers+playlist",
  },
];

const diffColor = (d: string) => d === "Hard" ? C.red : d === "Medium" ? C.amber : C.green;


const DOMAINS = [
  {
    id: "web", name: "Web Development", icon: "🌐", color: C.purple,
    progress: 0, difficulty: "Intermediate", time: "8 week plan",
    skills: ["HTML", "CSS", "JavaScript", "React", "TypeScript", "Node.js", "REST APIs", "Testing", "Deployment", "Performance"],
    demand: 96, salary: "₹18–35 LPA",
  },
  {
    id: "ai", name: "AI / Machine Learning", icon: "🧠", color: C.cyan,
    progress: 0, difficulty: "Advanced", time: "14 week plan",
    skills: ["Python", "Statistics", "scikit-learn", "PyTorch", "Transformers", "MLOps", "Model Deployment"],
    demand: 99, salary: "₹25–60 LPA",
  },
  {
    id: "ds", name: "Data Science", icon: "📊", color: C.green,
    progress: 0, difficulty: "Intermediate", time: "10 week plan",
    skills: ["Python", "SQL", "Jupyter", "Pandas", "Statistics", "Machine Learning", "Power BI", "Data Visualization"],
    demand: 94, salary: "₹15–30 LPA",
  },
  {
    id: "cloud", name: "Cloud Computing", icon: "☁️", color: C.blue,
    progress: 0, difficulty: "Intermediate", time: "12 week plan",
    skills: ["Linux", "Networking", "AWS", "Azure", "Google Cloud", "Docker", "Terraform", "Monitoring"],
    demand: 92, salary: "₹20–45 LPA",
  },
  {
    id: "cyber", name: "Cybersecurity", icon: "🔒", color: C.red,
    progress: 0, difficulty: "Advanced", time: "16 week plan",
    skills: ["Security Foundations", "SIEM", "OWASP", "Penetration Testing", "NIST Framework"],
    demand: 88, salary: "₹20–50 LPA",
  },
  {
    id: "devops", name: "DevOps", icon: "⚙️", color: C.amber,
    progress: 0, difficulty: "Intermediate", time: "9 week plan",
    skills: ["Git", "Bash", "CI/CD", "Docker", "Ansible", "Kubernetes", "Monitoring"],
    demand: 91, salary: "₹18–40 LPA",
  },
  {
    id: "mobile", name: "Mobile App Development", icon: "📱", color: C.pink,
    progress: 0, difficulty: "Intermediate", time: "7 week plan",
    skills: ["Flutter", "Kotlin", "REST APIs", "Local Storage", "Testing", "Performance", "App Publishing"],
    demand: 84, salary: "₹15–28 LPA",
  },
  {
    id: "test", name: "Software Testing", icon: "🧪", color: C.teal,
    progress: 0, difficulty: "Beginner", time: "6 week plan",
    skills: ["Testing Fundamentals", "Postman", "Cypress", "Selenium", "Playwright", "CI/CD", "Quality Practices"],
    demand: 79, salary: "₹10–22 LPA",
  },
];


export { SUBJECTS, DOMAINS, diffColor };

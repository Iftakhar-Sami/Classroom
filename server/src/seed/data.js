/* Demo data. Dates are relative to "now" where it matters. */
const days = (n, h = 23, m = 59) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, m, 0, 0); return d; };
const hoursAgo = (h) => new Date(Date.now() - h * 3600000);

const { catalog } = require("./catalog");

module.exports = {
  catalog,
  // [name, session, level now (Fall 2026), status]
  batches: [
    ["SWE 2020", "2020-21", 8, "graduated"],
    ["SWE 2021", "2021-22", 7, "active"],
    ["SWE 2022", "2022-23", 5, "active"],
    ["SWE 2023", "2023-24", 3, "active"],
    ["SWE 2024", "2024-25", 1, "active"],
  ],
  students: [
    ["2020831001", "Sabbir Rahman", "SWE 2020"], ["2020831002", "Lamia Haque", "SWE 2020"],
    ["2021831001", "Ashik Mahmud", "SWE 2021"], ["2021831002", "Raisa Karim", "SWE 2021"], ["2021831003", "Nafis Iqbal", "SWE 2021"],
    ["2022831001", "Rafi Hasan", "SWE 2022"], ["2022831002", "Nusrat Jahan", "SWE 2022"], ["2022831003", "Sadia Islam", "SWE 2022"],
    ["2022831004", "Imran Kabir", "SWE 2022"], ["2022831005", "Farhan Kabir", "SWE 2022"], ["2022831006", "Meherun Nesa", "SWE 2022"],
    ["2022831007", "Oyshi Akter", "SWE 2022"], ["2022831020", "Tanvir Ahmed", "SWE 2022"], ["2022831099", "Proma Chowdhury", "SWE 2022", "inactive"],
    ["2023831001", "Arif Hossain", "SWE 2023"], ["2023831002", "Tasnim Rahman", "SWE 2023"], ["2023831003", "Zarin Tasnim", "SWE 2023"],
    ["2024831001", "Mahin Chowdhury", "SWE 2024"], ["2024831002", "Ishrat Jahan", "SWE 2024"], ["2024831003", "Tahmid Hasan", "SWE 2024"], ["2024831004", "Rumana Akter", "SWE 2024"],
    // More students per batch, so every list looks like a real class.
    ["2020831003", "Sabrina Islam", "SWE 2020"], ["2020831004", "Tanim Sarker", "SWE 2020"], ["2020831005", "Mehjabin Islam", "SWE 2020"],
    ["2020831006", "Samia Hossain", "SWE 2020"], ["2020831007", "Sakib Karim", "SWE 2020"], ["2020831008", "Ehsan Alam", "SWE 2020"],
    ["2020831009", "Sabrina Haque", "SWE 2020"], ["2020831010", "Samia Uddin", "SWE 2020"], ["2020831011", "Puja Majumder", "SWE 2020"],
    ["2020831012", "Tasfia Ferdous", "SWE 2020"], ["2020831013", "Navid Hossain", "SWE 2020"], ["2020831014", "Mim Siddique", "SWE 2020"],
    ["2020831015", "Nafisa Bhuiyan", "SWE 2020"], ["2020831016", "Nowshin Karim", "SWE 2020"],
    ["2021831004", "Zannat Hossain", "SWE 2021"], ["2021831005", "Anika Siddique", "SWE 2021"], ["2021831006", "Sanjida Sarker", "SWE 2021"],
    ["2021831007", "Ridwan Alam", "SWE 2021"], ["2021831008", "Nowshin Mahmud", "SWE 2021"], ["2021831009", "Sourav Debnath", "SWE 2021"],
    ["2021831010", "Tanjila Haque", "SWE 2021"], ["2021831011", "Wasifa Sarker", "SWE 2021"], ["2021831012", "Jubayer Kabir", "SWE 2021"],
    ["2021831013", "Siam Haque", "SWE 2021"], ["2021831014", "Asif Ahmed", "SWE 2021"], ["2021831015", "Habiba Bhuiyan", "SWE 2021"],
    ["2021831016", "Afia Siddique", "SWE 2021"], ["2021831017", "Junaid Rahman", "SWE 2021"], ["2021831018", "Maliha Chowdhury", "SWE 2021"],
    ["2022831008", "Riya Das", "SWE 2022"], ["2022831009", "Anika Ahmed", "SWE 2022"], ["2022831010", "Farzana Siddique", "SWE 2022"],
    ["2022831011", "Jannat Rahman", "SWE 2022"], ["2022831012", "Afia Chowdhury", "SWE 2022"], ["2022831013", "Fardin Rahman", "SWE 2022"],
    ["2022831014", "Purba Saha", "SWE 2022"], ["2022831015", "Jubayer Hossain", "SWE 2022"], ["2022831016", "Sourav Das", "SWE 2022"],
    ["2022831017", "Rafia Mahmud", "SWE 2022"], ["2022831018", "Zannat Khan", "SWE 2022"], ["2022831019", "Sneha Mondal", "SWE 2022"],
    ["2022831021", "Joy Saha", "SWE 2022"],
    ["2023831004", "Afia Ferdous", "SWE 2023"], ["2023831005", "Afia Sultana", "SWE 2023"], ["2023831006", "Farzana Mahmud", "SWE 2023"],
    ["2023831007", "Hasib Haque", "SWE 2023"], ["2023831008", "Fariha Ferdous", "SWE 2023"], ["2023831009", "Purba Ghosh", "SWE 2023"],
    ["2023831010", "Anika Talukder", "SWE 2023"], ["2023831011", "Shahriar Chowdhury", "SWE 2023"], ["2023831012", "Faria Akter", "SWE 2023"],
    ["2023831013", "Faria Haque", "SWE 2023"], ["2023831014", "Nabila Sultana", "SWE 2023"], ["2023831015", "Fariha Nahar", "SWE 2023"],
    ["2023831016", "Mahfuz Rahman", "SWE 2023"], ["2023831017", "Fahim Siddique", "SWE 2023"], ["2023831018", "Mahfuz Ferdous", "SWE 2023"],
    ["2023831019", "Tanjila Ferdous", "SWE 2023"], ["2023831020", "Tithi Saha", "SWE 2023"],
    ["2024831005", "Tahsin Khan", "SWE 2024"], ["2024831006", "Zahin Miah", "SWE 2024"], ["2024831007", "Joy Paul", "SWE 2024"],
    ["2024831008", "Dipto Majumder", "SWE 2024"], ["2024831009", "Nowshin Alam", "SWE 2024"], ["2024831010", "Hasib Talukder", "SWE 2024"],
    ["2024831011", "Tasfia Uddin", "SWE 2024"], ["2024831012", "Nabila Haque", "SWE 2024"], ["2024831013", "Tahmina Karim", "SWE 2024"],
    ["2024831014", "Navid Haque", "SWE 2024"], ["2024831015", "Minhaj Siddique", "SWE 2024"], ["2024831016", "Nabila Islam", "SWE 2024"],
    ["2024831017", "Dipto Debnath", "SWE 2024"], ["2024831018", "Saif Haque", "SWE 2024"], ["2024831019", "Maliha Akter", "SWE 2024"],
  ],
  // Students with a ready account (password Student@123). Others activate their own.
  studentAccounts: ["2022831001", "2022831002", "2022831005", "2023831001"],
  semesters: [
    { key: "spr26", name: "Spring 2026", status: "completed", startLabel: "Jan 2026", endLabel: "Jun 2026", routineStatus: "published" },
    { key: "fall26", name: "Fall 2026", status: "active", startLabel: "Jul 2026", endLabel: "ongoing" },
  ],
  // Which level each batch was at in each semester.
  levels: {
    spr26: { "SWE 2020": 8, "SWE 2021": 6, "SWE 2022": 4, "SWE 2023": 2 },
    fall26: { "SWE 2021": 7, "SWE 2022": 5, "SWE 2023": 3, "SWE 2024": 1 },
  },
  teachers: [
    { key: "t1", name: "Dr. Kamal Ahmed", email: "kamal.ahmed@iict.edu", designation: "Professor" },
    { key: "t2", name: "Nadia Sultana", email: "nadia.sultana@iict.edu", designation: "Assistant Professor" },
    { key: "t3", name: "Mahmudul Hasan", email: "mahmudul.hasan@iict.edu", designation: "Lecturer", mustChangePassword: true },
  ],
  // Teacher per course code in each semester. Missing = not assigned yet.
  assign: {
    spr26: {
      "SWE0613-4220": "t1", "SWE0613-3231": "t2", "SWE0613-3233": "t1", "SWE0619-3243": "t2", "SWE0613-3234": "t1",
      "SWE0613-2233": "t1", "SWE0613-2234": "t1", "SWE0613-2229": "t3", "SWE0613-2227": "t2",
      "SWE0613-1227": "t1", "SWE0613-1228": "t3", "SWE0613-1225": "t3", "MAT0541-1207W": "t2",
    },
    fall26: {
      "SWE0613-4125": "t3", "SWE0612-4129": "t3", "SWE0610-4150": "t1",
      "SWE0613-3121": "t1", "CSE0612-3113W": "t2", "CSE0612-3114W": "t2", "SWE0612-3130": "t1",
      "SWE0613-2123": "t2", "SWE0613-2124": "t3", "SWE0613-2122": "t1",
      "SWE0613-1121": "t3", "SWE0541-1123": "t2",
    },
  },
  // Hand-written detail for some courses: [midterm1, midterm2, evaluation].
  courseData: {
    "fall26:SWE0613-3121": {
      contents: [
        { title: "Architecture document template", body: "Use this template for your project's architecture and design document.", attachment: "architecture-template.docx", published: true },
        { title: "Layered vs MVC notes", body: "Comparison table from Week 2.", published: true },
        { title: "Design patterns review checklist", body: "What we look for in the pattern review.", published: false },
      ],
      report: { status: "draft", method: "best", marks: { "2022831001": [14, 17, 9], "2022831002": [18, 16, 8], "2022831004": [12, 13, 7], "2022831005": [15, 11, 8] } },
      attendance: { dates: ["2026-07-19", "2026-07-22", "2026-07-26", "2026-07-29", "2026-08-02"], log: {
        "2022831001": [1, 1, 1, 1, 1], "2022831002": [1, 1, 0, 1, 1], "2022831003": [1, 0, 0, 0, 1], "2022831004": [0, 1, 1, 0, 1], "2022831005": [1, 0, 1, 1, 1], "2022831007": [1, 1, 1, 0, 1], "2022831020": [1, 1, 0, 1, 1] } },
    },
    "fall26:CSE0612-3113W": {
      contents: [{ title: "Lab report template", body: "", attachment: "lab-report-template.docx", published: true }],
      report: { status: "submitted", method: "average", marks: { "2022831001": [15, 17, 8], "2022831002": [15, 16, 8], "2022831003": [17, 18, 9], "2022831004": [12, 14, 7], "2022831005": [13, 12, 7], "2022831006": [16, 15, 8], "2022831007": [14, 16, 8], "2022831020": [11, 13, 6] },
        events: ["Published to students", "Final report sent to the IICT office"] },
      attendance: { dates: ["2026-07-23", "2026-07-30", "2026-08-06"], log: {
        "2022831001": [1, 1, 1], "2022831002": [1, 1, 0], "2022831003": [1, 0, 1], "2022831004": [1, 1, 1], "2022831005": [0, 1, 0], "2022831006": [1, 1, 1], "2022831007": [1, 1, 1], "2022831020": [1, 0, 1] } },
    },
    "fall26:SWE0612-3130": {
      contents: [
        { title: "HTML & CSS refresher", body: "Flexbox and grid cheat sheet.", attachment: "css-layout-cheatsheet.pdf", published: true },
        { title: "REST API lab", body: "Build a small Express API with three endpoints.", published: false },
      ],
      report: { status: "published", method: "weighted", bestWeight: 70, marks: { "2022831001": [17, 15, 9], "2022831002": [16, 18, 9], "2022831003": [15, 12, 8], "2022831005": [11, 14, 6], "2022831007": [16, 16, 9] },
        queries: { "2022831005": "My evaluation should be 7, I submitted the second lab late with permission." },
        events: ["Midterm: weighted 70% best / 30% other", "Published to students", "Farhan Kabir raised a query"] },
      attendance: { dates: ["2026-07-20", "2026-07-22", "2026-07-27", "2026-07-29"], log: {
        "2022831001": [1, 1, 1, 1], "2022831002": [1, 1, 1, 1], "2022831003": [1, 1, 0, 1], "2022831004": [1, 1, 1, 0], "2022831005": [0, 1, 0, 0], "2022831006": [1, 1, 1, 1], "2022831007": [1, 1, 1, 0] } },
    },
    "fall26:SWE0613-2123": {
      contents: [
        { title: "Classes and objects — slides", body: "Encapsulation, constructors and the this keyword.", attachment: "oop-week1.pdf", published: true },
        { title: "Inheritance lab sheet", body: "Lab 3: build a shape hierarchy with abstract classes.", published: true },
      ],
    },
    "fall26:SWE0613-2122": { contents: [{ title: "Greedy and prefix sums", body: "Problem set 1 with editorial notes.", published: true }] },
    "spr26:SWE0613-2233": {
      report: { status: "approved", method: "best", marks: { "2022831001": [16, 18, 9], "2022831002": [17, 15, 8], "2022831003": [19, 18, 10], "2022831005": [12, 14, 7] },
        events: ["Published to students", "Final report sent to the IICT office", "Approved by the IICT office"] },
      attendance: { dates: ["2026-01-12", "2026-01-19", "2026-01-26", "2026-02-02"], log: {
        "2022831001": [1, 1, 1, 0], "2022831002": [1, 1, 1, 1], "2022831003": [1, 0, 1, 1], "2022831005": [1, 1, 0, 1] } },
    },
  },
  extraSessions: [{ sem: "fall26", code: "SWE0612-3130", by: "t1", day: "Thu", start: "15:30", end: "16:30", room: "Lab 3" }],
  assignments: [
    { key: "as1", sem: "fall26", course: "SWE0613-3121", by: "t1", title: "Architecture document — first draft", instructions: "Submit the first draft of your team's architecture document using the template, with at least two design patterns explained.", due: days(6, 23, 59), total: 20, allowLate: false, attachment: "architecture-template.docx", marksPublished: false,
      submissions: [{ reg: "2022831002", file: "architecture-team3.docx", at: days(0, 9, 30) }] },
    { key: "as2", sem: "fall26", course: "SWE0612-3130", by: "t1", title: "Personal portfolio page", instructions: "Build a responsive one-page portfolio with HTML and CSS only. Submit a zip.", due: days(-2, 23, 59), total: 10, allowLate: true, marksPublished: true,
      submissions: [
        { reg: "2022831001", file: "portfolio-rafi.zip", at: days(-3, 20, 0), mark: 9, feedback: "Clean layout and good use of grid." },
        { reg: "2022831003", file: "portfolio-sadia.zip", at: days(-2, 22, 40), mark: 8, feedback: "Nice work. Check contrast on the footer." },
      ] },
    { key: "as3", sem: "fall26", course: "CSE0612-3113W", by: "t2", title: "Lab report 4", instructions: "Use the lab report template from the course contents.", due: days(2, 23, 59), total: 20, allowLate: true, attachment: "lab-report-template.docx", marksPublished: false,
      submissions: [{ reg: "2022831003", file: "lab4-sadia.docx", at: days(0, 11, 5) }] },
    { key: "as4", sem: "fall26", course: "CSE0612-3114W", by: "t2", title: "Packet Tracer: subnetting lab", instructions: "Design the subnet plan for the given campus network and submit the .pkt file.", due: days(1, 18, 0), total: 10, allowLate: true, marksPublished: false, submissions: [] },
    { key: "as5", sem: "fall26", course: "SWE0613-2123", by: "t2", title: "Shape hierarchy lab", instructions: "Implement Shape, Circle and Rectangle with an abstract area() method and unit tests.", due: days(4, 23, 59), total: 10, allowLate: true, marksPublished: false,
      submissions: [{ reg: "2023831002", file: "shapes-tasnim.zip", at: days(0, 8, 15) }] },
    { key: "as6", sem: "spr26", course: "SWE0613-2233", by: "t1", title: "CPU scheduling worksheet", instructions: "Draw the Gantt charts for FCFS, SJF and round robin and compare the waiting times.", due: new Date("2026-03-10T23:59:00+06:00"), total: 10, allowLate: false, attachment: "scheduling-worksheet.pdf", marksPublished: true,
      submissions: [{ reg: "2022831001", file: "scheduling-rafi.pdf", at: new Date("2026-03-09T21:10:00+06:00"), mark: 8, feedback: "Good charts. Recheck the round robin waiting time for P3." }] },
  ],
  announcements: [
    { from: "t1", course: "SWE0613-3121", category: "exam", title: "Midterm 2 on Sunday", description: "Covers architectural styles and the creational patterns. Room 105.", at: hoursAgo(2), due: days(3, 10, 0) },
    { from: "t1", course: "SWE0612-3130", category: "notice", title: "Lab 3 projector fixed", description: "Wednesday's lab runs as normal.", at: hoursAgo(3) },
    { from: "t2", course: "CSE0612-3113W", category: "notice", title: "Office hours shifted to 3 PM", description: "Applies for the remainder of the semester.", at: hoursAgo(5) },
    { from: "t1", course: "SWE0613-3121", category: "results", title: "Midterm 1 marks are in", description: "Check the Grades page once the marks are published.", at: hoursAgo(10) },
    { from: "t2", course: "SWE0613-2123", category: "exam", title: "OOP quiz 1 on Monday", description: "Covers classes, objects and inheritance.", at: hoursAgo(16), due: days(5, 9, 0) },
    { from: "admin", course: null, category: "exam", title: "Semester final exam schedule published", description: "The final exam routine for all IICT batches is on the notice board and attached here.", at: hoursAgo(4), attachment: "final-exam-routine.pdf" },
    { from: "admin", course: null, audience: "teachers", category: "results", title: "Send Fall 2026 final reports by 10 January", description: "Teachers: publish marks to students and send each course's final report to the IICT office by 10 January.", at: hoursAgo(30) },
    { from: "admin", course: null, audience: "students", category: "notice", title: "Semester registration closes Sunday", description: "All IICT students must confirm course registration with the office before Sunday.", at: hoursAgo(26) },
  ],
  joinRequests: [
    // Students of an older batch retaking a course with SWE 2022.
    { reg: "2021831002", name: "Raisa Karim", sem: "fall26", course: "SWE0613-3121", at: hoursAgo(26) },
    { reg: "2021831003", name: "Nafis Iqbal", sem: "fall26", course: "SWE0612-3130", at: hoursAgo(5) },
  ],
};

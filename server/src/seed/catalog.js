/* The programme's course list (BSc in Software Engineering, IICT), by
   semester level 1st–8th, exactly as the office gave it. Kinds:
   - lab: the title has "Lab" (3-hour blocks in a lab room)
   - project: project work, thesis and viva (graded, no weekly classes)
   - internship: the 18-credit 8th-semester internship (no classes)
   Used by the demo seed and by `npm run catalog:load`. */
const rows = [
  // 1st semester
  [1, "SWE0613-1121", "Structured Programming Language", 3],
  [1, "SWE0613-1122", "Structured Programming Language Lab", 1.5],
  [1, "SWE0541-1123", "Discrete Mathematics", 3],
  [1, "EEE0712-1101W", "Basic Electrical and Electronic Circuits", 3],
  [1, "EEE0712-1102W", "Basic Electrical and Electronic Circuits Lab", 1.5],
  [1, "MAT0541-1105W", "Coordinate Geometry and Calculus", 3],
  [1, "ENG0231-1101W", "Effective Communication in English", 2],
  [1, "ENG0231-1102W", "English Language Lab 1", 1],
  // 2nd semester
  [2, "SWE0613-1225", "Introduction to Software Engineering", 3],
  [2, "SWE0613-1227", "Data Structure", 3],
  [2, "SWE0613-1228", "Data Structure Lab", 2],
  [2, "PHY0533-1203W", "Mechanics, Wave, Heat & Thermodynamics", 3],
  [2, "MAT0541-1207W", "Linear and Abstract Algebra", 3],
  [2, "STA0542-1201W", "Basic Statistics", 3],
  [2, "SOC0314-1203W", "Sociology for Engineers", 3],
  [2, "SWE0610-1250", "Project Work-I", 2],
  // 3rd semester
  [3, "SWE0613-2122", "Introduction to Competitive Programming", 2],
  [3, "SWE0613-2123", "Object Oriented Programming", 3],
  [3, "SWE0613-2124", "Object Oriented Programming Language Lab", 2],
  [3, "SWE0613-2125", "Software Requirement Engineering", 2],
  [3, "SWE0613-2126", "Software Requirement Engineering Lab", 1.5],
  [3, "CSE0613-2119W", "Computer Architecture", 3],
  [3, "STA0542-2101W", "Probability and Probability Distributions", 3],
  [3, "BUS0411-2101W", "Cost and Management Accounting", 3],
  [3, "ECO0311-2105W", "Principles of Economics", 3],
  // 4th semester
  [4, "SWE0613-2227", "Theory of Computation", 2],
  [4, "SWE0613-2229", "Algorithm Design & Analysis", 3],
  [4, "SWE0613-2230", "Algorithm Design & Analysis Lab", 1.5],
  [4, "SWE0541-2231", "Numerical Analysis", 2],
  [4, "SWE0541-2232", "Numerical Analysis Lab", 1.5],
  [4, "SWE0613-2233", "Operating Systems and System Programming", 3],
  [4, "SWE0613-2234", "Operating Systems and System Programming Lab", 1.5],
  [4, "SWE0613-2235", "Introduction to Data Science", 2],
  [4, "SWE0613-2236", "Introduction to Data Science Lab", 1.5],
  [4, "SWE0688-2237", "Management Information System", 2],
  [4, "SWE0610-2250", "Project Work-II", 2],
  // 5th semester
  [5, "SWE0613-3121", "Software Architecture and Design Patterns", 3],
  [5, "SWE0613-3122", "Software Architecture and Design Patterns Lab", 1.5],
  [5, "SWE0619-3123", "Artificial Intelligence", 3],
  [5, "SWE0619-3124", "Artificial Intelligence Lab", 1.5],
  [5, "SWE0612-3127", "Database Management System", 3],
  [5, "SWE0612-3128", "Database Management System Lab", 2],
  [5, "SWE0612-3130", "Web Technologies", 2],
  [5, "CSE0612-3113W", "Computer Networking", 3],
  [5, "CSE0612-3114W", "Computer Networking Lab", 1.5],
  // 6th semester
  [6, "SWE0613-3231", "Software Usability and Metrics", 2],
  [6, "SWE0613-3233", "Software Verification and Validation", 2],
  [6, "SWE0613-3234", "Software Verification and Validation Lab", 1.5],
  [6, "SWE0611-3242", "Technical Writing And Presentation", 2],
  [6, "SWE0619-3243", "Machine Learning", 3],
  [6, "SWE0619-3244", "Machine Learning Lab", 1.5],
  [6, "BUS0414-3201W", "Entrepreneurship Development", 2],
  [6, "SWE0488-2235", "Ethics and Cyber Law", 2],
  [6, "SWE0610-3250", "Project Work-III", 2],
  // 7th semester
  [7, "SWE0613-4125", "Software Project Management", 2],
  [7, "SWE0613-4126", "Software Project Management Lab", 1],
  [7, "SWE0612-4129", "Information and Network Security", 2],
  [7, "SWE0612-4130", "Information and Network Security Lab", 1.5],
  [7, "SWE0612-3225", "Distributed System", 2],
  [7, "SWE0612-3226", "Distributed System Lab", 1.5],
  [7, "SWE06**", "Option", 3],
  [7, "SWE06**", "Option Lab", 1.5],
  [7, "SWE0610-4150", "Thesis/Project", 4],
  // 8th semester
  [8, "SWE0613-4220", "Internship", 18],
  [8, "SWE0610-4160", "Comprehensive Viva Voce", 1],
];

function kindOf(title) {
  if (/\bLab\b/.test(title)) return "lab";
  if (/^Internship$/i.test(title)) return "internship";
  if (/Project Work|Thesis|Viva Voce/i.test(title)) return "project";
  return "theory";
}

const catalog = rows.map(([level, code, title, credits]) => ({ level, code, title, credits, kind: kindOf(title) }));

module.exports = { catalog, kindOf };

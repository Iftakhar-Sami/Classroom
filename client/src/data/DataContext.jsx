import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";
import { COURSE_TINTS } from "../theme/tokens";

const DataCtx = createContext(null);

/* Turns API payloads into the shapes the views use (Date objects, course
   colours, submissions keyed by assignment then reg). */
const toCourse = (c) => ({ ...c, ...COURSE_TINTS[c.colorIndex % COURSE_TINTS.length] });
const toNotice = (a) => ({ ...a, due: a.due ? new Date(a.due) : null });
function splitAssignments(list) {
  const assignments = [];
  const submissions = {};
  for (const { submissions: subs, ...a } of list) {
    assignments.push({ ...a, due: new Date(a.due), createdAt: a.createdAt ? new Date(a.createdAt) : null });
    submissions[a.id] = Object.fromEntries(Object.entries(subs).map(([reg, s]) => [reg, { ...s, at: new Date(s.at) }]));
  }
  return { assignments, submissions };
}

/* What each role loads. Every key maps to one API call. */
const LOADERS = {
  courses: () => api.courses.list().then((l) => l.map(toCourse)),
  semesters: () => api.semesters.list(),
  batches: () => api.batches.list(),
  catalog: () => api.catalog.list(),
  rooms: () => api.rooms.list(),
  routine: () => api.routine.view(),
  announcements: () => api.announcements.list().then((l) => l.map(toNotice)),
  grades: () => api.grades.all(),
  attendance: () => api.attendance.all(),
  teachers: () => api.teachers.list(),
  students: () => api.students.list(),
  joinRequests: () => api.enrollments.requests(),
  assignments: () => api.assignments.list(),
};
const KEYS_FOR = {
  admin: ["courses", "semesters", "batches", "catalog", "rooms", "routine", "announcements", "grades", "attendance", "teachers", "students"],
  teacher: ["courses", "semesters", "batches", "rooms", "routine", "announcements", "grades", "attendance", "assignments", "joinRequests"],
  student: ["courses", "semesters", "routine", "announcements", "grades", "attendance", "assignments", "joinRequests"],
};

export function DataProvider({ children }) {
  const { user } = useAuth();
  const [state, setState] = useState({});
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const reload = useCallback(async (keys) => {
    const list = (keys || KEYS_FOR[user.role]).filter((k) => KEYS_FOR[user.role].includes(k));
    const results = await Promise.all(list.map((k) => LOADERS[k](user.role)));
    setState((s) => {
      const next = { ...s };
      list.forEach((k, i) => {
        if (k === "assignments") Object.assign(next, splitAssignments(results[i]));
        else next[k] = results[i];
      });
      return next;
    });
  }, [user.role]);

  useEffect(() => {
    reload().then(() => setLoaded(true)).catch((e) => { setError(e.message); setLoaded(true); });
  }, [reload]);

  /* Runs an API call, then refreshes the data it affects. Errors show in
     the banner and resolve to undefined, so callers can just await it. */
  const act = useCallback(async (fn, keys) => {
    try {
      const result = await fn();
      await reload(keys);
      setError("");
      return result ?? true;
    } catch (e) {
      setError(e.message);
      return undefined;
    }
  }, [reload]);

  /* Replaces one entry of a keyed map (grades or attendance by course id)
     without refetching the whole map. */
  const patchOne = useCallback((key, id, value) => {
    setState((s) => ({ ...s, [key]: { ...(s[key] || {}), [id]: typeof value === "function" ? value(s[key]?.[id]) : value } }));
  }, []);

  /* Like act, for calls that answer with the one updated entry (a course's
     grade report or attendance sheet): puts it in place, then refreshes
     only `alsoReload`. */
  const actOne = useCallback(async (fn, key, id, alsoReload = []) => {
    try {
      const result = await fn();
      patchOne(key, id, result);
      if (alsoReload.length) await reload(alsoReload);
      setError("");
      return result ?? true;
    } catch (e) {
      setError(e.message);
      if (key) await reload([key]).catch(() => {});
      return undefined;
    }
  }, [reload, patchOne]);

  const value = useMemo(() => {
    const courses = state.courses || [];
    const semesters = state.semesters || [];
    // Non-admins don't get the teacher list; build names from their courses and notices.
    const teachers = state.teachers || Object.values(Object.fromEntries([
      ...courses.filter((c) => c.teacherId).map((c) => [c.teacherId, { id: c.teacherId, name: c.teacherName, designation: c.teacherDesignation, status: "active" }]),
      ...(state.announcements || []).filter((a) => a.from !== "admin").map((a) => [a.from, { id: a.from, name: a.authorName, status: "active" }]),
      ...(user.role === "teacher" ? [[user.id, { id: user.id, name: user.name, designation: user.designation, status: "active" }]] : []),
    ]));
    return {
      ...state, loaded, error, setError, reload, act, actOne, patchOne,
      courses, semesters, teachers,
      batches: state.batches || [],
      catalog: state.catalog || [],
      rooms: state.rooms || [],
      routine: state.routine || { semester: null, published: false, batches: [], sessions: [] },
      students: state.students || [],
      announcements: state.announcements || [],
      grades: state.grades || {},
      attendanceData: state.attendance || {},
      assignments: state.assignments || [],
      submissions: state.submissions || {},
      joinRequests: state.joinRequests || [],
    };
  }, [state, loaded, error, reload, act, actOne, patchOne, user]);

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export const useData = () => useContext(DataCtx);

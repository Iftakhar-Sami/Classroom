const { badRequest } = require("../utils/httpError");

/* validate({ body, params, query }) with zod schemas; parsed values replace the raw ones. */
module.exports = (schemas) => (req, _res, next) => {
  for (const part of ["params", "query", "body"]) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (!result.success) {
      const issue = result.error.issues[0];
      const field = issue.path.join(".");
      return next(badRequest(field ? `${field}: ${issue.message}` : issue.message, result.error.issues));
    }
    req[part] = result.data;
  }
  next();
};

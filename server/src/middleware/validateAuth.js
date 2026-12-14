const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegistrationBody(body) {
  if (
    typeof body?.name !== "string"
    || !body.name.trim()
    || body.name.trim().length > 100
    || typeof body.email !== "string"
    || !emailPattern.test(body.email.trim())
    || typeof body.password !== "string"
    || body.password.length < 10
  ) {
    return "Provide a name, valid email, and password of at least 10 characters.";
  }
  return null;
}

export function validateLoginBody(body) {
  if (typeof body?.email !== "string" || !emailPattern.test(body.email.trim()) || typeof body.password !== "string") {
    return "A valid email and password are required.";
  }
  return null;
}

export function validateRegistration(_req, res, next) {
  const error = validateRegistrationBody(_req.body);
  if (error) return res.status(400).json({ error });
  return next();
}

export function validateLogin(_req, res, next) {
  const error = validateLoginBody(_req.body);
  if (error) return res.status(400).json({ error });
  return next();
}

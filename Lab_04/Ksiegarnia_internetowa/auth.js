const jwt = require("jsonwebtoken");

const SECRET_KEY = "SECRET_KEY";

function verifyToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  if (!authHeader) {
    return res.status(401).json({ message: "Brak tokena!" });
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    return res.status(401).json({ message: "Brak tokena!" });
  }

  jwt.verify(token, SECRET_KEY, (err, decoded) => {
    if (err) {
      return res.status(401).json({ message: "Token niepoprawny!" });
    }
    req.user = decoded;
    next();
  });
}

module.exports = { verifyToken, SECRET_KEY };

require("dotenv").config();

const app = require("./backend/server");
const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Leafy Plant Store running at http://localhost:${PORT}`);
  });
}

module.exports = app;

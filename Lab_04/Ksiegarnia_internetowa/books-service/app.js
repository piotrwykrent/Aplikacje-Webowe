const express = require("express");
const { Sequelize, DataTypes } = require("sequelize");
const { verifyToken } = require("../auth");

const app = express();
app.use(express.json());

const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: "./books-service/books.db",
  logging: false,
});

const Book = sequelize.define(
  "Book",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    author: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    year: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    tableName: "books",
    timestamps: false,
  },
);

app.get("/api/books", async (req, res) => {
  const books = await Book.findAll();
  res.json(books);
});

app.get("/api/books/:bookId", async (req, res) => {
  const book = await Book.findByPk(req.params.bookId);
  if (!book) {
    return res.status(404).json({ message: "Book not found" });
  }
  res.json(book);
});

app.post("/api/books", verifyToken, async (req, res) => {
  const { title, author, year } = req.body;
  if (!title || !author || !year) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  const book = await Book.create({ title, author, year });
  res.status(201).json({ id: book.id });
});

app.delete("/api/books/:bookId", verifyToken, async (req, res) => {
  const deleted = await Book.destroy({ where: { id: req.params.bookId } });
  if (!deleted) {
    return res.status(404).json({ message: "Book not found" });
  }
  res.status(200).json({ message: "Book deleted" });
});

sequelize.sync().then(() => {
  app.listen(3001, () => {
    console.log("Books service running on port 3001");
  });
});

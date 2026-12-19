const express = require("express");
const { Sequelize, DataTypes } = require("sequelize");
const { verifyToken } = require("../auth");

const app = express();
app.use(express.json());

const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: "./orders-service/orders.db",
  logging: false,
});

const Order = sequelize.define(
  "Order",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    bookId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    tableName: "orders",
    timestamps: false,
  },
);

app.get("/api/orders/:userId", async (req, res) => {
  const orders = await Order.findAll({
    where: { userId: req.params.userId },
  });
  res.json(orders);
});

app.post("/api/orders", verifyToken, async (req, res) => {
  const { userId, bookId, quantity } = req.body;
  if (!userId || !bookId || !quantity) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  try {
    const response = await fetch(`http://127.0.0.1:3001/api/books/${bookId}`);
    if (!response.ok) {
      return res.status(404).json({ message: "Book does not exist" });
    }

    const order = await Order.create({ userId, bookId, quantity });
    res.status(201).json({ id: order.id });
  } catch (error) {
    res.status(500).json({ message: "Error communicating with books service" });
  }
});

app.delete("/api/orders/:orderId", verifyToken, async (req, res) => {
  const deleted = await Order.destroy({ where: { id: req.params.orderId } });
  if (!deleted) {
    return res.status(404).json({ message: "Order not found" });
  }
  res.status(200).json({ message: "Order deleted" });
});

app.patch("/api/orders/:orderId", verifyToken, async (req, res) => {
  const order = await Order.findByPk(req.params.orderId);
  if (!order) {
    return res.status(404).json({ message: "Order not found" });
  }

  const { quantity, bookId } = req.body;
  if (quantity !== undefined) order.quantity = quantity;
  if (bookId !== undefined) order.bookId = bookId;

  await order.save();
  res.json(order);
});

sequelize.sync().then(() => {
  app.listen(3002, () => {
    console.log("Orders service running on port 3002");
  });
});

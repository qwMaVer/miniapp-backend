const express = require("express");
const cors = require("cors");

const { Pool } = require("pg");

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// 🔗 Подключение к PostgreSQL
const pool = new Pool({
  user: "postgres_user",         // твой пользователь PostgreSQL
  host: "localhost",        // если в Docker — имя контейнера
  database: "postgres_db",  // твоя база
  password: "postgres_password",// пароль
  port: 5430,               // стандартный порт
});

// 🚀 Проверка подключения
pool.connect()
  .then(() => console.log("✅ Подключение к PostgreSQL успешно"))
  .catch(err => console.error("❌ Ошибка подключения:", err));

// 🔹 Создание или получение пользователя
app.post("/user", async (req, res) => {
  const { id, first_name, username } = req.body;

  try {
    let result = await pool.query("SELECT * FROM users WHERE id = $1", [id]);

    if (result.rows.length === 0) {
      await pool.query(
        "INSERT INTO users (id, first_name, username, balance) VALUES ($1, $2, $3, $4)",
        [id, first_name, username, 100] // стартовый баланс
      );
      result = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка на сервере" });
  }
});

// 🔹 Получение данных пользователя
app.get("/user/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: "User not found" });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка при получении пользователя" });
  }
});

// 🔹 Крутка рулетки
app.post("/user/spin", async (req, res) => {
  const { id } = req.body;

  try {
    const user = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
    if (user.rows.length === 0) return res.status(404).json({ error: "User not found" });

    if (user.rows[0].balance < 10) {
      return res.status(400).json({ error: "Недостаточно ⭐" });
    }

    // уменьшаем баланс
    await pool.query("UPDATE users SET balance = balance - 10 WHERE id = $1", [id]);

    // выбираем случайный приз
    const prizes = [
      "🎁 50⭐ бонус",
      "🎉 Стикер Telegram",
      "🌟 NFT приз",
      "😢 Пусто",
      "🔥 Редкий NFT",
    ];
    const prize = prizes[Math.floor(Math.random() * prizes.length)];

    // сохраняем приз
    await pool.query("INSERT INTO prizes (user_id, prize_name) VALUES ($1, $2)", [id, prize]);

    // если приз — бонус звёзды, добавляем баланс
    if (prize === "🎁 50⭐ бонус") {
      await pool.query("UPDATE users SET balance = balance + 50 WHERE id = $1", [id]);
    }

    // возвращаем пользователя с новым балансом
    const updatedUser = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
    res.json({ ...updatedUser.rows[0], prize });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка при крутке рулетки" });
  }
});

// 🔹 Пополнение баланса
app.post("/user/addBalance", async (req, res) => {
  const { id, amount } = req.body;
  try {
    await pool.query("UPDATE users SET balance = balance + $1 WHERE id = $2", [amount, id]);
    const result = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка пополнения баланса" });
  }
});

// 🔹 История призов пользователя
app.get("/user/:id/prizes", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      "SELECT prize_name, created_at FROM prizes WHERE user_id = $1 ORDER BY created_at DESC",
      [id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка получения истории призов" });
  }
});

// 🚀 Запуск сервера
app.listen(PORT, () => {
  console.log(`Backend запущен на http://localhost:${PORT}`);
});

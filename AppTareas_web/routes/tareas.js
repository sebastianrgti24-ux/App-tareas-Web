// routes/tareas.js
import express from "express";
import connection from "../config/db.js";

const router = express.Router();

// Obtener todas las tareas
router.get("/", async (req, res) => {
  try {
    const [rows] = await connection.query("SELECT * FROM tareas");
    res.json(rows);
  } catch (error) {
    console.error("Error al obtener tareas:", error);
    res.status(500).send("Error del servidor");
  }
});

// routes/tareas.js
// ... (mantiene imports y router.get)

// Agregar una nueva tarea (POST) - VERSIÓN CORREGIDA
router.post("/", async (req, res) => {
  try {
    const { titulo, descripcion, fecha } = req.body;

    // Validaciones mínimas
    if (!titulo || titulo.trim() === "") {
      return res.status(400).json({ error: "El título es requerido" });
    }

    // 🛑 ATENCIÓN AL CAMBIO: Solo insertamos titulo y descripcion
    // (Excluimos 'fecha' para evitar error de formato, y 'completada' porque tiene default)
    const [result] = await connection.query(
      "INSERT INTO tareas (titulo, descripcion) VALUES (?, ?)",
      [titulo, descripcion || null]
    );

    // devolver la tarea creada con el id
    res.status(201).json({
      id: result.insertId,
      titulo,
      descripcion: descripcion || null,
      fecha: null, // Devolvemos null ya que no se insertó (o puedes dejar que el GET la obtenga)
      completada: 0 
    });
  } catch (error) {
    // 💡 IMPORTANTE: Ahora este error debería aparecer en tu consola de Node.js
    console.error("Error al agregar tarea (FALLO DE BD):", error);
    res.status(500).send("Error del servidor");
  }
});

export default router;
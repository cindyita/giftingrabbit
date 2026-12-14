<?php
class QueryModel {
    private $db;
    private $data;
    public function __construct(){
        $this->data = array();
        $host = DB_HOST;
        $dbname = DB_NAME;
        $user = DB_USER;
        $pass = DB_PASS;
        $this->db = new PDO('mysql:host='.$host.';dbname='.$dbname.';charset=utf8mb4', $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        ]);
    }

    /**
     * Valida nombres de tablas y columnas (no se pueden pasar como parámetros en PDO).
     * Solo se aceptan letras, números y guion bajo.
     */
    private function identifier($name) {
        if (!is_string($name) || !preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $name)) {
            throw new InvalidArgumentException('Identificador SQL no válido: ' . $name);
        }
        return $name;
    }

    /**
     * Lista de columnas para SELECT: "*" o nombres separados por coma.
     */
    private function columnList($columns) {
        if (!$columns || $columns === '*') {
            return '*';
        }
        $cols = array_map('trim', explode(',', $columns));
        return implode(', ', array_map([$this, 'identifier'], $cols));
    }

    private function executeQuery($query, $params) {
        $stmt = $this->db->prepare($query);
        $stmt->execute($params);
        return $stmt;
    }

    /**
     * Consulta libre con parámetros (:nombre). Devuelve [] si falla.
     */
    public function query($query, $params = array()) {
        try {
            $stmt = $this->executeQuery($query, $params);
            if ($stmt->columnCount() === 0) {
                return $stmt->rowCount() > 0 ? 1 : 0;
            }
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log('QueryModel::query: ' . $e->getMessage());
            return [];
        }
    }

    public function insert($table, $data) {
        $table = $this->identifier($table);
        $columns = array_map([$this, 'identifier'], array_keys($data));

        $query = "INSERT INTO $table (" . implode(', ', $columns) . ") VALUES (:" . implode(', :', $columns) . ")";

        try {
            $stmt = $this->db->prepare($query);
            $stmt->execute($data);
            return 1;
        } catch (PDOException $e) {
            error_log('QueryModel::insert: ' . $e->getMessage());
            return 0;
        }
    }

    /**
     * $condition debe usar marcadores (:w_id) y sus valores van en $params.
     * Ejemplo: select('REG_EXCHANGES', 'id = :w_id', [':w_id' => $id])
     */
    public function select($table, $condition, $params = [], $columns = null) {
        $query = "SELECT " . $this->columnList($columns) . " FROM " . $this->identifier($table) . " WHERE $condition";

        try {
            $this->data = $this->executeQuery($query, $params)->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log('QueryModel::select: ' . $e->getMessage());
            $this->data = array();
        }

        return $this->data;
    }

    public function selectUnique($table, $condition, $params = [], $columns = null) {
        $rows = $this->select($table, $condition, $params, $columns);
        return $rows[0] ?? 0;
    }

    /**
     * Los marcadores de $condition deben empezar con :w_ para no chocar con las columnas de $data.
     */
    public function update($table, $data, $condition, $params = []) {
        $table = $this->identifier($table);

        $setValues = [];
        $values = [];
        foreach ($data as $key => $value) {
            $col = $this->identifier($key);
            $setValues[] = "$col = :set_$col";
            $values[":set_$col"] = $value;
        }

        if (!$setValues) {
            return 0;
        }

        $query = "UPDATE $table SET " . implode(', ', $setValues) . " WHERE $condition";

        try {
            $stmt = $this->db->prepare($query);
            $stmt->execute(array_merge($values, $params));
            return 1;
        } catch (PDOException $e) {
            error_log('QueryModel::update: ' . $e->getMessage());
            return 0;
        }
    }

    public function delete($table, $condition, $params = []) {
        $query = "DELETE FROM " . $this->identifier($table) . " WHERE $condition";

        try {
            $this->executeQuery($query, $params);
            return 1;
        } catch (PDOException $e) {
            error_log('QueryModel::delete: ' . $e->getMessage());
            return 0;
        }
    }

    public function lastid($table = null){
        return (int) $this->db->lastInsertId();
    }

}

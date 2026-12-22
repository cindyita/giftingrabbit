<?php
/**
 * API JSON para la app móvil (Capacitor).
 *
 * Uso: POST /api/?action=<accion>
 *  - Cuerpo JSON o multipart/form-data (para imágenes).
 *  - Autenticación: cabecera X-Auth-Token con el token que devuelve "login".
 *  - Respuesta siempre: {"result": <valor>}. Los códigos son los mismos que usa la web
 *    (1 ok, 0 error, 5 sin sesión, 6 sin permiso, etc.).
 *
 * Reutiliza las mismas funciones que la web (src/controllers/actions.php) y las mismas consultas
 * (src/models/exchangeData.php), así que permisos, sorteo y validaciones son idénticos.
 */

define('API_MODE', true);

// Nunca imprimir errores: romperían el JSON y las cabeceras CORS
ini_set('display_errors', '0');

require_once __DIR__ . '/../config.php';

/*-------- CORS --------*/

$allowedOrigins = ['capacitor://localhost', 'ionic://localhost', 'http://localhost', 'https://localhost'];
if (defined('API_ALLOWED_ORIGINS')) {
    $allowedOrigins = array_merge($allowedOrigins, (array) API_ALLOWED_ORIGINS);
}
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin && (in_array($origin, $allowedOrigins, true) || preg_match('#^http://(localhost|127\.0\.0\.1)(:\d+)?$#', $origin))) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, X-Auth-Token');
    header('Access-Control-Max-Age: 86400');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

// Se cargan después de enviar CORS: si algo falla aquí, la app recibe un error y no "sin conexión"
require_once __DIR__ . '/../src/models/queryModel.php';
require_once __DIR__ . '/../src/models/exchangeData.php';
require_once __DIR__ . '/../src/resources/security.php';
require_once __DIR__ . '/../src/controllers/actions.php';

register_shutdown_function(function () {
    $e = error_get_last();
    if ($e && in_array($e['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
        error_log('API fatal: ' . $e['message'] . ' en ' . $e['file'] . ':' . $e['line']);
    }
});

/*-------- Respuesta --------*/

/**
 * Todo lo que imprimen las acciones (incluido el "echo 5; exit" de requireLogin)
 * se envuelve en {"result": ...} al terminar.
 */
ob_start(function ($buffer) {
    $raw = trim($buffer);
    if ($raw === '') {
        $result = null;
    } else {
        $decoded = json_decode($raw, true);
        $result = json_last_error() === JSON_ERROR_NONE ? $decoded : $raw;
    }
    return json_encode(['result' => $result], JSON_UNESCAPED_UNICODE);
});

set_exception_handler(function ($e) {
    error_log('API: ' . $e->getMessage());
    while (ob_get_level()) {
        ob_end_clean();
    }
    http_response_code(500);
    echo json_encode(['result' => 'error']);
});

/*-------- Entrada --------*/

$contentType = $_SERVER['CONTENT_TYPE'] ?? '';
if (stripos($contentType, 'application/json') !== false) {
    $json = json_decode(file_get_contents('php://input'), true);
    $_POST = is_array($json) ? $json : [];
}

$action = $_GET['action'] ?? '';

// Diagnóstico: abre /api/index.php?action=ping en el navegador del teléfono
if ($action === 'ping') {
    try {
        $pingDb = new QueryModel();
        $tables = $pingDb->query("SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('SYS_API_TOKENS', 'REG_API_ATTEMPTS')");
        $folders = [];
        foreach (['img-profile' => '/../assets/img/user/img-profile', 'exchanges' => '/../assets/img/exchanges'] as $name => $dir) {
            $path = __DIR__ . $dir;
            if (!is_dir($path)) {
                @mkdir($path, 0755, true);
            }
            $folders[$name] = !is_dir($path) ? 'no existe' : (is_writable($path) ? 'ok' : 'sin permisos de escritura');
        }
        echo json_encode([
            'api' => 'ok',
            'db' => 'ok',
            'api_tables' => (int) ($tables[0]['n'] ?? 0) === 2 ? 'ok' : 'faltan: corre sql/api_migration.sql',
            'image_folders' => $folders,
            'max_image' => maxImageText(),
            'php_limits' => ['upload_max_filesize' => ini_get('upload_max_filesize'), 'post_max_size' => ini_get('post_max_size')],
        ]);
    } catch (Throwable $e) {
        error_log('API ping: ' . $e->getMessage());
        echo json_encode(['api' => 'ok', 'db' => 'no conecta']);
    }
    exit;
}

$db = new QueryModel();

/*-------- Tokens --------*/

function apiTokenFromRequest() {
    $token = $_SERVER['HTTP_X_AUTH_TOKEN'] ?? '';
    if (!$token && preg_match('/^Bearer\s+(\S+)$/i', $_SERVER['HTTP_AUTHORIZATION'] ?? '', $m)) {
        $token = $m[1];
    }
    return is_string($token) ? $token : '';
}

function apiCreateToken($db, $id_user) {
    $token = bin2hex(random_bytes(32));
    $db->insert('SYS_API_TOKENS', [
        'id_user' => $id_user,
        'token_hash' => hash('sha256', $token),
        'timestamp_create' => timestamp(),
        'last_used' => timestamp(),
        'expiration_date' => gmdate('Y-m-d H:i:s', time() + 90 * 24 * 3600),
    ]);
    return $token;
}

/** Si el token es válido, llena $_SESSION como lo haría el login web (solo en memoria). */
function apiAuthenticate($db) {
    $token = apiTokenFromRequest();
    if ($token === '') {
        return null;
    }
    $hash = hash('sha256', $token);
    $row = $db->query("SELECT id, id_user FROM SYS_API_TOKENS WHERE token_hash = :hash AND expiration_date >= :now", [':hash' => $hash, ':now' => timestamp()]);
    if (!$row) {
        return null;
    }
    $user = $db->query("SELECT u.*, r.name as rolname, r.status as rolstatus FROM SYS_USER u JOIN SYS_ROL r ON u.id_rol = r.id WHERE u.id = :id", [':id' => $row[0]['id_user']]);
    if (!$user) {
        return null;
    }
    unset($user[0]['password']);
    $_SESSION = ['status_login' => 1, 'userdata' => $user[0]];

    $db->update('SYS_API_TOKENS', ['last_used' => timestamp()], 'id = :w_id', [':w_id' => $row[0]['id']]);
    return (int) $row[0]['id'];
}

/** Llamado por deleteAccount(): borra los tokens del usuario. */
function onAccountDeleted($id_user) {
    $db = new QueryModel();
    $db->delete('SYS_API_TOKENS', 'id_user = :w_user', [':w_user' => $id_user]);
}

/*-------- Límite de intentos (en lugar de reCAPTCHA) --------*/

function apiRateLimit($db, $action, $max, $minutes) {
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    $since = gmdate('Y-m-d H:i:s', time() - $minutes * 60);
    $count = $db->query("SELECT COUNT(*) AS n FROM REG_API_ATTEMPTS WHERE ip = :ip AND action = :action AND timestamp_create >= :since", [':ip' => $ip, ':action' => $action, ':since' => $since]);
    if ((int) ($count[0]['n'] ?? 0) >= $max) {
        http_response_code(429);
        echo json_encode('too_many_attempts');
        exit;
    }
    $db->insert('REG_API_ATTEMPTS', ['ip' => $ip, 'action' => $action, 'timestamp_create' => timestamp()]);
    if (random_int(1, 100) === 1) {
        $db->query("DELETE FROM REG_API_ATTEMPTS WHERE timestamp_create < :old", [':old' => gmdate('Y-m-d H:i:s', time() - 86400)]);
    }
}

$limits = [
    'login' => [10, 15],
    'signup' => [5, 60],
    'forgotPassword' => [5, 60],
    'sendContactForm' => [5, 60],
    'checkusername' => [60, 15],
    'checkemail' => [60, 15],
    'deleteAccount' => [5, 60],
];
if (isset($limits[$action])) {
    apiRateLimit($db, $action, $limits[$action][0], $limits[$action][1]);
}

$currentTokenId = apiAuthenticate($db);

/*-------- Acciones propias de la API --------*/

function apiLogin($db) {
    $data = getData();
    $username = trim((string) ($data['username'] ?? ''));
    $pass = $data['pass'] ?? '';

    $user = $db->query("SELECT id, password FROM SYS_USER WHERE username = :username OR email = :username", [':username' => $username]);
    $user = $user[0] ?? null;

    if ($username === '' || !$user || !verifyPassword($pass, $user['password'] ?? '')) {
        echo 0;
        return;
    }

    if (passwordNeedsUpgrade($db, $user['password'])) {
        $db->update('SYS_USER', ['password' => hashPassword($db, $pass)], 'id = :w_id', [':w_id' => $user['id']]);
    }

    echo json_encode([
        'token' => apiCreateToken($db, (int) $user['id']),
        'user' => getUserById($db, (int) $user['id']),
    ]);
}

/** Acciones que solo leen datos (en la web estos datos los arman las páginas). */
$apiActions = [
    'login' => function () use ($db) {
        apiLogin($db);
    },
    'logout' => function () use ($db, &$currentTokenId) {
        if ($currentTokenId) {
            $db->delete('SYS_API_TOKENS', 'id = :w_id', [':w_id' => $currentTokenId]);
        }
        echo 1;
    },
    'me' => function () use ($db) {
        echo json_encode(getUserById($db, requireLogin()));
    },
    'myExchanges' => function () use ($db) {
        echo json_encode(getUserExchanges($db, requireLogin()));
    },
    'exchange' => function () use ($db) {
        $id_user = requireLogin();
        $detail = getExchangeDetail($db, postInt(getData(), 'id_exchange'), $id_user);
        if (!$detail) {
            echo 6;
            return;
        }
        echo json_encode($detail);
    },
    'comments' => function () use ($db) {
        $id_user = requireLogin();
        $id = postInt(getData(), 'id_exchange');
        requireMember($db, $id, $id_user);
        echo json_encode(getExchangeComments($db, $id));
    },
    'myWishGift' => function () use ($db) {
        $id_user = requireLogin();
        $id = postInt(getData(), 'id_exchange');
        requireMember($db, $id, $id_user);
        echo json_encode(getMyWishGift($db, $id, $id_user)[0] ?? null);
    },
    'user' => function () use ($db) {
        requireLogin();
        $user = getUserById($db, postInt(getData(), 'id'), true);
        echo $user ? json_encode($user) : 0;
    },
];

/** Acciones de la web que se usan tal cual (mismas funciones). */
$sharedActions = [
    'signup', 'forgotPassword', 'checkusername', 'checkemail',
    'saveprofile', 'saveSettings', 'deleteAccount', 'sendContactForm',
    'createExchange', 'joinExchange', 'exitExchange', 'deleteExchange', 'editExchange',
    'kickUserExchange', 'giveAdmin', 'entranceLock', 'entranceUnlock',
    'newCommentPost', 'deleteCommentPost',
    'newWantGift', 'deleteWantGift',
    'newContact', 'deleteContact', 'resultContact',
    'makeRaffle', 'viewResultsRaffle', 'sendResultsByEmail',
];

if (isset($apiActions[$action])) {
    $apiActions[$action]();
} elseif (in_array($action, $sharedActions, true)) {
    $action();

    // Al cambiar la contraseña se cierran las demás sesiones de la app
    if ($action === 'saveSettings' && !empty($_POST['pass']) && trim((string) ob_get_contents()) === '1' && $currentTokenId) {
        $db->delete('SYS_API_TOKENS', 'id_user = :w_user AND id <> :w_id', [':w_user' => currentUserId(), ':w_id' => $currentTokenId]);
    }
} else {
    http_response_code(404);
    echo json_encode('unknown_action');
}

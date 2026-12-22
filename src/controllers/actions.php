<?php
/**
 * Funciones de acciones compartidas por la web (actionsController.php) y la API móvil (api/index.php).
 * Requiere que ya estén cargados config.php, queryModel.php y security.php.
 */

function getData(){
    return $_POST ?? [];
}

/*-------- Helpers de seguridad --------*/

function currentUserId(){
    if (isset($_SESSION['status_login'], $_SESSION['userdata']['id'])) {
        return (int) $_SESSION['userdata']['id'];
    }
    return 0;
}

/** Corta la petición con 5 si no hay sesión iniciada. */
function requireLogin(){
    $id = currentUserId();
    if (!$id) {
        echo 5;
        exit;
    }
    return $id;
}

function postInt($data, $key){
    return (int) ($data[$key] ?? 0);
}

/** Rol del usuario en el intercambio: 1 admin, 0 participante, null si no pertenece. */
function exchangeRole($db, $id_exchange, $id_user){
    $r = $db->query("SELECT role FROM REL_USER_EXCHANGE WHERE id_exchange = :id_exchange AND id_user = :id_user", [':id_exchange' => $id_exchange, ':id_user' => $id_user]);
    return isset($r[0]['role']) ? (int) $r[0]['role'] : null;
}

/** Corta la petición con 6 si el usuario no pertenece al intercambio. */
function requireMember($db, $id_exchange, $id_user){
    if (exchangeRole($db, $id_exchange, $id_user) === null) {
        echo 6;
        exit;
    }
}

/** Corta la petición con 6 si el usuario no es admin del intercambio. */
function requireExchangeAdmin($db, $id_exchange, $id_user){
    if (exchangeRole($db, $id_exchange, $id_user) !== 1) {
        echo 6;
        exit;
    }
}

function verifyRecaptcha($data){
    // La app móvil no puede mostrar reCAPTCHA; la API usa límite de intentos por IP en su lugar
    if (defined('API_MODE') && API_MODE) {
        return true;
    }
    $response = $data['g-recaptcha-response'] ?? '';
    if (!is_string($response) || $response === '') {
        return false;
    }
    $url = 'https://www.google.com/recaptcha/api/siteverify?' . http_build_query([
        'secret' => RECAPTCHA_SECRET,
        'response' => $response,
        'remoteip' => $_SERVER['REMOTE_ADDR'] ?? '',
    ]);
    $result = @file_get_contents($url);
    $json = $result ? json_decode($result) : null;
    return !empty($json->success);
}

/*-------- Contraseñas --------*/

/** Misma regla que el formulario: mínimo 6 caracteres, con letras y números. */
function validPassword($pass){
    return is_string($pass) && strlen($pass) >= 6 && preg_match('/[a-zA-Z]/', $pass) && preg_match('/\d/', $pass);
}

/** Acepta hashes nuevos (password_hash) y los md5 viejos. */
function verifyPassword($plain, $stored){
    if (!is_string($plain) || !is_string($stored) || $stored === '') {
        return false;
    }
    if (str_starts_with($stored, '$')) {
        return password_verify($plain, $stored);
    }
    return hash_equals(strtolower($stored), md5($plain));
}

/**
 * La columna SYS_USER.password debe tener al menos 60 caracteres para guardar password_hash().
 * Mientras no se corra la migración (sql/security_migration.sql) se sigue guardando md5
 * para no truncar contraseñas y dejar a usuarios sin acceso.
 */
function passwordColumnReady($db){
    static $ready = null;
    if ($ready === null) {
        $r = $db->query("SELECT CHARACTER_MAXIMUM_LENGTH AS len FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'SYS_USER' AND COLUMN_NAME = 'password'");
        $ready = isset($r[0]['len']) && (int) $r[0]['len'] >= 60;
        if (!$ready) {
            error_log('SYS_USER.password es menor a 60 caracteres: corre sql/security_migration.sql para usar password_hash().');
        }
    }
    return $ready;
}

function hashPassword($db, $plain){
    return passwordColumnReady($db) ? password_hash($plain, PASSWORD_DEFAULT) : md5($plain);
}

function passwordNeedsUpgrade($db, $stored){
    if (!passwordColumnReady($db)) {
        return false;
    }
    return !str_starts_with((string) $stored, '$') || password_needs_rehash($stored, PASSWORD_DEFAULT);
}

/*-------- Archivos --------*/

/*-------- Imágenes --------*/

/** Último error de subida de imagen (texto para mostrar al usuario). */
function lastUploadError($message = null) {
    static $last = '';
    if ($message !== null) {
        $last = $message;
    }
    return $last;
}

/** Convierte "8M", "512K"... de php.ini a bytes. */
function iniBytes($value) {
    $value = trim((string) $value);
    $num = (float) $value;
    switch (strtolower(substr($value, -1))) {
        case 'g': $num *= 1024;
        case 'm': $num *= 1024;
        case 'k': $num *= 1024;
    }
    return (int) $num;
}

/** Tamaño máximo real de imagen: el menor entre 5 MB y lo que permite el servidor. */
function maxImageBytes() {
    $limits = array_filter([5 * 1024 * 1024, iniBytes(ini_get('upload_max_filesize')), iniBytes(ini_get('post_max_size'))]);
    return min($limits);
}

function maxImageText() {
    return rtrim(rtrim(number_format(maxImageBytes() / 1048576, 1), '0'), '.') . ' MB';
}

/**
 * Si el envío completo supera post_max_size, PHP descarta TODO el formulario ($_POST y $_FILES vacíos).
 * Hay que detectarlo para no guardar campos vacíos (p. ej. borrar la biografía).
 */
function requestTooLarge() {
    $length = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    $max = iniBytes(ini_get('post_max_size'));
    return empty($_POST) && empty($_FILES) && $length > 0 && $max > 0 && $length > $max;
}

/** Responde el error de imagen en un formato que entienden la web y la app. */
function imageUploadFailed($message = null) {
    echo json_encode(['error' => 'image', 'message' => $message ?: lastUploadError()]);
}

/**
 * Sube una imagen validando su contenido real (no solo la extensión).
 * Crea la carpeta si no existe. Devuelve el nombre final o null (el motivo queda en lastUploadError()).
 * Cada subida usa un nombre nuevo para que el navegador y la app no muestren la imagen vieja en caché.
 */
function uploadImage($file, $directory, $baseName){
    $fail = function ($message, $log = null) {
        if ($log) {
            error_log('uploadImage: ' . $log);
        }
        lastUploadError($message);
        return null;
    };

    $error = $file['error'] ?? UPLOAD_ERR_NO_FILE;
    if ($error === UPLOAD_ERR_INI_SIZE || $error === UPLOAD_ERR_FORM_SIZE) {
        return $fail('La imagen pesa demasiado. El máximo es ' . maxImageText() . '.');
    }
    if ($error === UPLOAD_ERR_PARTIAL) {
        return $fail('La imagen no se terminó de subir. Intenta de nuevo.');
    }
    if ($error !== UPLOAD_ERR_OK) {
        return $fail('El servidor no pudo recibir la imagen.', 'código de error de PHP ' . $error);
    }
    if (($file['size'] ?? 0) > maxImageBytes()) {
        return $fail('La imagen pesa demasiado. El máximo es ' . maxImageText() . '.');
    }

    $info = @getimagesize($file['tmp_name']);
    $types = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_GIF => 'gif', IMAGETYPE_WEBP => 'webp'];
    if (!$info || !isset($types[$info[2]])) {
        return $fail('El archivo no es una imagen válida. Usa JPG, PNG, GIF o WEBP.');
    }

    $directory = rtrim($directory, '/') . '/';
    if (!is_dir($directory) && !@mkdir($directory, 0755, true)) {
        return $fail('El servidor no pudo guardar la imagen.', 'no existe y no se pudo crear la carpeta ' . $directory);
    }
    if (!is_writable($directory)) {
        return $fail('El servidor no pudo guardar la imagen.', 'sin permisos de escritura en ' . $directory);
    }

    $fileName = $baseName . '_' . bin2hex(random_bytes(4)) . '.' . $types[$info[2]];
    if (!move_uploaded_file($file['tmp_name'], $directory . $fileName)) {
        return $fail('El servidor no pudo guardar la imagen.', 'move_uploaded_file falló en ' . $directory);
    }
    return $fileName;
}

function login(){
    $data = getData();

    try{
        if (!verifyRecaptcha($data)) {
            echo 2;
            return;
        }

        $db = new QueryModel();
        $username = trim($data['username'] ?? '');
        $pass = $data['pass'] ?? '';

        $user = $db->query("SELECT u.*, r.name as rolname, r.status as rolstatus FROM SYS_USER u JOIN SYS_ROL r ON u.id_rol = r.id WHERE username = :username OR email = :username", [':username' => $username]);
        $user = $user[0] ?? null;

        if ($username !== '' && $user && verifyPassword($pass, $user['password'] ?? '')) {

            if (passwordNeedsUpgrade($db, $user['password'])) {
                $db->update('SYS_USER', ['password' => hashPassword($db, $pass)], 'id = :w_id', [':w_id' => $user['id']]);
            }

            session_regenerate_id(true);
            $_SESSION['userdata'] = [];
            foreach ($user as $key => $value) {
                if($key != "password"){
                    $_SESSION['userdata'][$key] = $value;
                }
            }
            $_SESSION['status_login'] = 1;

            echo 1;
        } else {
            echo 0;
        }

    }catch(Exception $e){
        error_log('login: ' . $e->getMessage());
        echo json_encode('error');
    }
}

function checkusername(){
    $db = new QueryModel();
    $data = getData();
    $username = trim($data['input'] ?? '');
    $value = $db->selectUnique("SYS_USER", "username = :w_username", [':w_username' => $username], "username");
    if($value){
        echo 1;
    }else{
        echo 0;
    }
}

function checkemail(){
    $db = new QueryModel();
    $data = getData();
    $email = trim($data['input'] ?? '');

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        echo 2;
        die();
    }

    $value = $db->selectUnique("SYS_USER", "email = :w_email", [':w_email' => $email], "email");
    if($value){
        echo 1;
    }else{
        echo 0;
    }
}

function signup() {
    $data = getData();
    try {
        if (!verifyRecaptcha($data)) {
            echo 6;
            return;
        }

        $email = trim($data['email'] ?? '');
        $username = trim($data['username'] ?? '');
        $name = trim($data['name'] ?? '');
        $pass = $data['pass'] ?? '';

        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $username === '' || preg_match('/\s/', $username) || !validPassword($pass)) {
            echo json_encode(0);
            return;
        }

        $db = new QueryModel();

        $exists = $db->query("SELECT id FROM SYS_USER WHERE username = :username OR email = :email", [':username' => $username, ':email' => $email]);
        if ($exists) {
            echo json_encode(0);
            return;
        }

        $insertData = [
            'email' => $email,
            'username' => $username,
            'name' => $name,
            'password' => hashPassword($db, $pass),
            'timezone'=> $data['timezone'] ?? '',
            'timestamp_create'=> timestamp()
        ];

        $register = $db->insert('SYS_USER', $insertData);

        if($register){
            require_once __DIR__ . '/../resources/email.php';

            sendEmailSMTP('admin@giftingrabbit.theblux.com', 'Gifting Rabbit', $email, $name, "Gracias por tu registro en GiftingRabbit", "Ha habido un error", ["host" => HOST_EMAIL, "username" => CONTACT_EMAIL, "password" => PASSWORD_EMAIL, "port" => PORT_EMAIL], ['title' => 'Gracias por tu registro en GiftingRabbit', 'content' => e($username).', gracias por registrarte en la página, esperamos que la pases bien haciendo intercambios con tus seres queridos. Recuerda que aún estamos en fase de desarrollo y pruebas, así que, pásate de vez en cuando para ver las novedades de la página y si tienes algún problema con tu cuenta envíanos un correo electrónico.']);
        }
        echo json_encode($register);

    } catch (Exception $e) {
        error_log('signup: ' . $e->getMessage());
        echo json_encode('error');
    }
}

function forgotPassword(){
    $data = getData();
    try {
        if (!verifyRecaptcha($data)) {
            echo 6;
            return;
        }

        $db = new QueryModel();
        $usernamemail = trim($data['usernamemail'] ?? '');

        $account = $db->query("SELECT id,username,email
            FROM SYS_USER
            WHERE username = :usernamemail OR email = :usernamemail", [":usernamemail" => $usernamemail]);

        $send = 0;
        if (!empty($account)) {

            // Invalida tokens anteriores del usuario
            $db->query("DELETE FROM REG_TOKENS WHERE id_user = :id_user", [':id_user' => $account[0]['id']]);

            $token = bin2hex(random_bytes(32));
            $hashedToken = md5($token);

            $reg = $db->insert('REG_TOKENS', ['token' => $hashedToken,'id_user'=>$account[0]['id'],'timestamp_create'=>timestamp(),'expiration_date'=>gmdate("Y-m-d H:i:s", time() + 3600)]);

            if($reg){
                require_once __DIR__ . '/../resources/email.php';

                $content = "<strong>Haz click aquí para recuperar tu contraseña (el enlace vence en 1 hora):</strong><br>
                <form method='get' action='".MAINURL."/recoverpass'>
                <input type='hidden' name='token' value='".$token."'>
                <button style='background-color: #fff5eb;border-radius: 1.5rem;padding: 10px 15px;border:2px solid #FF8211;z-index: 0;font-weight: 600;font-size: 14pt;color: #FF8211;transition: 0.3s ease;cursor: pointer;' type='submit'>Recuperar contraseña</button>
                </form>";

                $send = sendEmailSMTP('admin@giftingrabbit.theblux.com', 'Gifting Rabbit', $account[0]['email'], $account[0]['username'], "Recuperación de contraseña", "Ha habido un error", ["host" => HOST_EMAIL, "username" => CONTACT_EMAIL, "password" => PASSWORD_EMAIL, "port" => PORT_EMAIL], ['title' => 'Recuperar contraseña de la cuenta: ' . e($account[0]['username']), 'content' => $content]);
            }

            echo json_encode($send);
        } else {
            echo 9;
        }

    } catch (Exception $e) {
        error_log('forgotPassword: ' . $e->getMessage());
        echo json_encode('error');
    }
}

function recoverPass(){
    $data = getData();
    try {
        if (!verifyRecaptcha($data)) {
            echo 6;
            return;
        }

        $token = $data['token'] ?? '';
        $newpass = $data['pass'] ?? '';

        if (!is_string($token) || $token === '' || !validPassword($newpass)) {
            echo 0;
            return;
        }

        $db = new QueryModel();

        // El usuario sale del token, nunca del formulario
        $tokens = $db->query("SELECT id_user FROM REG_TOKENS WHERE token = :token AND expiration_date >= :now", [':token' => md5($token), ':now' => timestamp()]);

        if (!$tokens) {
            echo 0;
            return;
        }

        $id_user = (int) $tokens[0]['id_user'];

        $reg = $db->update('SYS_USER', ['password' => hashPassword($db, $newpass)], "id = :w_id", [':w_id' => $id_user]);
        $db->query("DELETE FROM REG_TOKENS WHERE id_user = :id_user", [":id_user" => $id_user]);

        echo json_encode($reg);

    } catch (Exception $e) {
        error_log('recoverPass: ' . $e->getMessage());
        echo json_encode('error');
    }
}

function saveprofile(){
    $id_user = requireLogin();
    if (requestTooLarge()) {
        imageUploadFailed('La imagen pesa demasiado. El máximo es ' . maxImageText() . '.');
        return;
    }
    $data = getData();
    $db = new QueryModel();

    // Profile image
    $newimgprofile = null;
    if (isset($_FILES['img-profile']) && !empty($_FILES['img-profile']['name'])) {
        $uploadDirectory = __DIR__ . '/../../assets/img/user/img-profile/';
        $oldImg = $db->query("SELECT img_profile FROM SYS_USER WHERE id = :id", [':id' => $id_user])[0]['img_profile'] ?? '';

        $newimgprofile = uploadImage($_FILES['img-profile'], $uploadDirectory, (string) $id_user);

        // Si la imagen falla no se guarda nada, para que el usuario lo vea y pueda reintentar
        if (!$newimgprofile) {
            imageUploadFailed();
            return;
        }

        if ($newimgprofile) {
            if ($oldImg && $oldImg !== $newimgprofile) {
                deleteFile($uploadDirectory . $oldImg);
            }
            $_SESSION['userdata']['img_profile'] = $newimgprofile;
        }
    }

    // Update data
    $updateData = [
        'biography' => $data['biography'] ?? ''
    ];

    foreach (['name', 'likes', 'dislikes', 'birthday'] as $field) {
        if (!empty($data[$field])) {
            $updateData[$field] = $data[$field];
        }
    }
    if ($newimgprofile) {
        $updateData['img_profile'] = $newimgprofile;
    }

    try {
        $register = $db->update('SYS_USER', $updateData, 'id = :w_id', [':w_id' => $id_user]);
        echo json_encode($register);
    } catch (Exception $e) {
        error_log('saveprofile: ' . $e->getMessage());
        echo json_encode('error');
    }
}

function updateProfile() {
    $id = requireLogin();
    $response = array();

    $db = new QueryModel();
    $user = $db->query("SELECT u.*, r.name AS rol FROM SYS_USER u
    LEFT JOIN SYS_ROL r ON u.id_rol = r.id WHERE u.id = :id", [":id" => $id]);
    $user = $user[0] ?? null;

    if ($user) {
        unset($user['password']);
    }

    $response['user'] = $user;

    echo json_encode($response);
}

function saveSettings(){
    $id_user = requireLogin();
    $data = getData();
    $db = new QueryModel();
    $updateData = [];

    if (!empty($data['email'])) {
        $email = trim($data['email']);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            echo 2;
            return;
        }
        $taken = $db->query("SELECT id FROM SYS_USER WHERE email = :email AND id <> :id", [':email' => $email, ':id' => $id_user]);
        if ($taken) {
            echo 0;
            return;
        }
        $updateData['email'] = $email;
    }

    if (!empty($data['pass'])) {
        if (!validPassword($data['pass'])) {
            echo 0;
            return;
        }
        $updateData['password'] = hashPassword($db, $data['pass']);
    }

    if (empty($updateData)) {
        echo json_encode(0);
        return;
    }

    try {
        $register = $db->update('SYS_USER', $updateData, 'id = :w_id', [':w_id' => $id_user]);
        if ($register && isset($updateData['email'])) {
            $_SESSION['userdata']['email'] = $updateData['email'];
        }
        echo json_encode($register);
    } catch (Exception $e) {
        error_log('saveSettings: ' . $e->getMessage());
        echo json_encode('error');
    }
}

function deleteAccount(){
    $id_user = requireLogin();
    $data = getData();

    if (verifyRecaptcha($data)) {

        $db = new QueryModel();

        $query = $db->query('SELECT role FROM REL_USER_EXCHANGE WHERE id_user = :id_user AND role = 1', [':id_user'=>$id_user]);

        if(!$query){

            $delete = $db->query('DELETE FROM REG_COMMENTS WHERE id_user = :id_user', [':id_user'=>$id_user]);
            $delete = $db->query('DELETE FROM REG_TOKENS WHERE id_user = :id_user', [':id_user'=>$id_user]);
            $delete = $db->query('DELETE FROM REG_WISHGIFTS WHERE id_user = :id_user', [':id_user'=>$id_user]);
            $delete = $db->query('DELETE FROM REL_USER_EXCHANGE WHERE id_user = :id_user', [':id_user'=>$id_user]);
            $delete = $db->query('DELETE FROM SYS_USER WHERE id = :id_user', [':id_user'=>$id_user]);

            if ($delete) {
                $_SESSION = [];
                if (session_status() === PHP_SESSION_ACTIVE) {
                    session_destroy();
                }
                if (function_exists('onAccountDeleted')) {
                    onAccountDeleted($id_user);
                }
            }

            echo json_encode($delete);

        }else{
            echo 10;
        }

    }else{
        echo 6;
    }
}

function sendContactForm(){
    $data = getData();

    if (verifyRecaptcha($data)) {

        require_once __DIR__ . '/../resources/email.php';

        $para = CONTACT_EMAIL;
        $subject = str_replace(["\r", "\n"], ' ', (string) ($data['subject'] ?? ''));
        $name = str_replace(["\r", "\n"], ' ', (string) ($data['name'] ?? ''));
        $user = currentUserId() ?: '';

        $mensaje = "<strong>New contact form message</strong><br><br> User id: " . e($user) . "<br> Email: " . e($data['email'] ?? '') . "<br> Message:<br> " . nl2br(e($data['comment'] ?? ''));

        $send = sendEmailSMTP($para, $name, $para, "pricture admin", $subject, $mensaje, ["host" => HOST_EMAIL, "username" => CONTACT_EMAIL, "password" => PASSWORD_EMAIL, "port" => PORT_EMAIL]);
        echo json_encode($send);
    }else{
        echo 6;
    }

}

function createExchange(){
    $id_user = requireLogin();
    if (requestTooLarge()) {
        imageUploadFailed('La imagen pesa demasiado. El máximo es ' . maxImageText() . '.');
        return;
    }
    $data = getData();
    $db = new QueryModel();

    $newFileName = null;
    if (isset($_FILES['img']) && !empty($_FILES['img']['name'])) {
        $newFileName = uploadImage($_FILES['img'], __DIR__ . '/../../assets/img/exchanges/', "gr" . $id_user . datetime());
        if (!$newFileName) {
            imageUploadFailed();
            return;
        }
    }

    $insertData = [
        'name' => $data['name'] ?? '',
        'about' => $data['about'] ?? '',
        'rules' => $data['rules'] ?? '',
        'type_gift' => $data['type_gift'] ?? '',
        'main_question' => $data['main_question'] ?? '',
        'min_price' => $data['min_price'] ?? null,
        'max_price' => $data['max_price'] ?? null,
        'img' => $newFileName,
        'id_user'=>$id_user,
        'event_date' => $data['event_date'] ?? null,
        'timestamp_create'=>timestamp()
    ];

    $res1 = $db->insert('REG_EXCHANGES', $insertData);
    $lastid = $db->lastid();

    if (!$res1 || !$lastid) {
        echo json_encode("Error");
        return;
    }

    $code = generateShortCode($lastid);

    $res2 = $db->update('REG_EXCHANGES', ['code' => $code], 'id = :w_id', [':w_id' => $lastid]);

    if($res2){
        $res = $db->insert('REL_USER_EXCHANGE', ['id_exchange'=>$lastid,'id_user'=>$id_user,'role'=>1]);
        echo json_encode($res);
    }else{
        echo json_encode("Error");
    }

}

function joinExchange(){
    $id_user = requireLogin();
    $data = getData();
    $db = new QueryModel();

    $query = $db->query('SELECT id,drawn_on,entrance_lock FROM REG_EXCHANGES WHERE code = :code', [':code' => (string) ($data['code'] ?? '')]);
    if($query){
        if(!$query[0]['drawn_on']){

            if (!$query[0]['entrance_lock']) {
                $reg = $db->select('REL_USER_EXCHANGE', 'id_exchange = :w_ex AND id_user = :w_user', [':w_ex' => $query[0]['id'], ':w_user' => $id_user]);
                if (!$reg) {
                    $res = $db->insert('REL_USER_EXCHANGE', ['id_exchange' => $query[0]['id'], 'id_user' => $id_user, 'role' => 0]);
                    echo json_encode($res);
                } else {
                    echo 4;
                }
            }else{
                echo 11;
            }

        }else{
            echo 9;
        }


    }else{
        echo 3;
    }

}

function updateFeedExchanges(){
    $id_user = requireLogin();
    $db = new QueryModel();
    $exchanges_user = $db->query("SELECT e.*,r.* FROM REL_USER_EXCHANGE r JOIN VIEW_EXCHANGES e ON r.id_exchange = e.id WHERE r.id_user = :id_user",[":id_user"=>$id_user]);
    $html = "";
    foreach ($exchanges_user as $value) {
        $crown = '';
        $drawn = '';
        $event_past = '';
        if ($value['role'] == 1) {
            $crown = ' <span class="text-warning"><i class="fa-solid fa-crown"></i></span>';
        }

        if ($value['drawn_on']) {
            $drawn = " <span class='text-info'>[Ya sorteado]</span>";
        }

        if (strtotime($value['event_date'] ?? '') < strtotime(date('Y-m-d'))) {
            $event_past = " <span class='text-danger'>[El evento ya pasó]</span>";
        }


        $html .= '<div class="green-card">
            <div class="head">
                <div class="img">
                    <a href="exchange?id='.(int)$value['id'].'">
                        <img src="./assets/img/exchanges/'.e($value['img']).'" alt="img intercambio" onerror="this.src = \'./assets/img/system/defaultimg.webp\'">
                    </a>
                </div>
                <div class="info">
                    <strong><a href="exchange?id='.(int)$value['id'].'">'.e($value['name']).$crown.$drawn.'</a></strong>
                    <span>Código: '.e($value['code']).'</span>
                    <span class="d-flex gap-2"><span>Usuarios: '.e($value['num_members']).'</span><span>Contactos: '.e($value['num_contacts']).'</span></span>
                    <span>Fecha del evento: <span class="dateFormat">'.e($value['event_date']).'</span>'.$event_past.'</span>
                </div>
            </div>
            <div class="options">
                <div class="dropdown">
                    <a class="btn button-options" data-bs-toggle="dropdown">
                        <i class="fa-solid fa-ellipsis-vertical"></i>
                    </a>
                    <ul class="dropdown-menu">
                        <li><a class="dropdown-item" onclick="copyToClipboard('.jsArg($value['code']).')">Copiar código <i class="fa-solid fa-clipboard"></i></a></li>
                        <li><a class="dropdown-item" href="exchange?id='.(int)$value['id'].'">Ver intercambio <i class="fa-solid fa-eye"></i></a></li>';
                        if ($value['role'] != 1) {
                            $html .= '<li><a class="dropdown-item" data-bs-toggle="modal" data-bs-target="#exitExchange" onclick="exitExchangeForm('.(int)$value['id'] . ',' . jsArg($value['name']).')">Salir del intercambio <i class="fa-solid fa-right-from-bracket"></i></a></li>';
                        } 
                        if ($value['role'] == 1) {
                            $html .= '<li><a class="dropdown-item text-danger" data-bs-toggle="modal" data-bs-target="#deleteExchange" onclick="deleteExchangeForm(' . (int)$value['id'] . ',' . jsArg($value['name']) . ')">Borrar intercambio <i class="fa-solid fa-trash"></i></a></li>';
                         } 
                    $html .= '</ul>
                </div>
            </div>
        </div>';
    }
    echo json_encode($html);
}

function exitExchange(){
    $id_user = requireLogin();
    $data = getData();
    $db = new QueryModel();
    $query = $db->delete('REL_USER_EXCHANGE', 'id_exchange = :w_ex AND id_user = :w_user AND role = 0', [':w_ex' => postInt($data, 'id'), ':w_user' => $id_user]);
    echo json_encode($query);
}

function deleteExchange(){
    $id_user = requireLogin();
    $data = getData();
    $db = new QueryModel();
    $id_exchange = postInt($data, 'id');

    requireExchangeAdmin($db, $id_exchange, $id_user);

    $query = $db->query('SELECT img FROM REG_EXCHANGES WHERE id = :id', [':id'=>$id_exchange]);
    if(!empty($query[0]['img'])){
        deleteFile(__DIR__ . '/../../assets/img/exchanges/'.$query[0]['img']);
    }

    $params = [':w_id' => $id_exchange];
    $query = $db->delete('REL_RESULT_RAFFLE', 'id_exchange = :w_id', $params);
    $query = $db->delete('REG_WISHGIFTS', 'id_exchange = :w_id', $params);
    $query = $db->delete('REL_USER_EXCHANGE', 'id_exchange = :w_id', $params);
    $query = $db->delete('REG_CONTACTS', 'id_exchange = :w_id', $params);
    $query = $db->delete('REG_COMMENTS', 'id_exchange = :w_id', $params);
    $query = $db->delete('REG_EXCHANGES', 'id = :w_id', $params);
    echo json_encode($query);
}

function kickUserExchange(){
    $id_user = requireLogin();
    $data = getData();
    $db = new QueryModel();
    $id_exchange = postInt($data, 'id_exchange');

    requireExchangeAdmin($db, $id_exchange, $id_user);

    $query = $db->delete('REL_USER_EXCHANGE', 'id_exchange = :w_ex AND id_user = :w_user AND role = 0', [':w_ex' => $id_exchange, ':w_user' => postInt($data, 'id_user')]);
    echo json_encode($query);
}

function newCommentPost(){
    $id_user = requireLogin();
    $data = getData();
    $id_exchange = postInt($data, 'id_exchange');
    $db = new QueryModel();

    requireMember($db, $id_exchange, $id_user);

    try {
        $insert = [
            'id_user'=> $id_user,
            'id_exchange' => $id_exchange,
            'comment' => $data['comment'] ?? '',
            'timestamp_create'=>timestamp()
        ];
        $register = $db->insert('REG_COMMENTS', $insert);
        echo json_encode($register);

    } catch (Exception $e) {
        error_log('newCommentPost: ' . $e->getMessage());
        echo json_encode('error');
    }
}

function updateCommentPost(){
    $id_user = requireLogin();
    $data = getData();
    $id = postInt($data, 'id_exchange');
    $db = new QueryModel();
    requireMember($db, $id, $id_user);
    try {
        $comments = $db->query("SELECT c.*, u.username, u.img_profile 
                        FROM REG_COMMENTS c 
                        LEFT JOIN SYS_USER u ON c.id_user = u.id 
                        WHERE c.id_exchange = :id_exchange
                        ORDER BY c.timestamp_create DESC",[":id_exchange"=>$id]);
        $exchange = $db->query("SELECT id_admin FROM VIEW_EXCHANGES WHERE id = :id",[":id"=>$id])[0] ?? ['id_admin' => null];
        $html = "";

        foreach ($comments as $value) {
            $html .= '<div class="w-100">
                    <div class="d-flex gap-2">
                        <div>
                            <div class="img-user">
                                <a href="user?id='.(int)$value['id_user'].'"><img src="./assets/img/'.($value['img_profile'] ? 'user/img-profile/'.e($value['img_profile']) : 'system/defaultprofile.webp').'" alt="image profile" onerror="this.src = \'./assets/img/system/defaultimgsq.webp\'"></a>
                            </div>
                        </div>
                        <div class="d-flex flex-column w-100">
                            <div class="d-flex justify-content-between">
                                <span class="user-name d-flex gap-1 flex-column flex-md-row">
                                    <a href="user?id='.(int)$value['id_user'].'">'.e($value['username']);
                                    if($value['id_user'] == $exchange['id_admin']){
                                        $html .= ' <span class="text-warning"><i class="fa-solid fa-crown"></i></span>';
                                    }
                                    $html .= '</a> <span class="ms-0 ms-md-2 text-secondary relativedate">'.e($value['timestamp_create']).'</span>
                                </span>
                                <span>';
                                    if (isset($_SESSION['status_login'])) {
                                        if ($id_user == $value['id_user'] || $_SESSION['userdata']['id_rol'] <= 2 || $id_user == $exchange['id_admin']) {
                                            $html .= '<a class="text-danger cursor-pointer" data-bs-toggle="modal" data-bs-target="#confirmDeleteComment" onclick="deleteComment('.(int)$value['id_user'] . ',' . (int)$value['id'] . ',' . (int)$id.')"><i class="fa-solid fa-trash"></i></a>';
                                        }
                                    }
                                $html .= '</span>
                            </div>
                            <span class="py-2 p-md-2">'.e($value['comment']).'</span>
                        </div>
                    </div>

                </div>';
        }
        echo json_encode($html);

    } catch (Exception $e) {
        error_log('updateCommentPost: ' . $e->getMessage());
        echo json_encode('error');
    }
}


function deleteCommentPost(){
    $id_user = requireLogin();
    $data = getData();
    $id_comm = postInt($data, 'id_comm');
    $db = new QueryModel();

    try {
        $comment = $db->query("SELECT c.id_user, e.id_admin FROM REG_COMMENTS c JOIN VIEW_EXCHANGES e ON c.id_exchange = e.id WHERE c.id = :id", [':id' => $id_comm]);
        if (!$comment) {
            echo 6;
            return;
        }

        $isOwner = (int) $comment[0]['id_user'] === $id_user;
        $isExchangeAdmin = (int) $comment[0]['id_admin'] === $id_user;
        $isSiteAdmin = isset($_SESSION['userdata']['id_rol']) && (int) $_SESSION['userdata']['id_rol'] <= 2;

        if (!$isOwner && !$isExchangeAdmin && !$isSiteAdmin) {
            echo 6;
            return;
        }

        $register = $db->delete('REG_COMMENTS', 'id = :w_id', [':w_id' => $id_comm]);
        echo json_encode($register);

    } catch (Exception $e) {
        error_log('deleteCommentPost: ' . $e->getMessage());
        echo json_encode('error');
    }
}

function giveAdmin(){
    $id_user = requireLogin();
    $data = getData();
    $db = new QueryModel();
    $id_exchange = postInt($data, 'id_exchange');
    $new_admin = postInt($data, 'id_user');

    requireExchangeAdmin($db, $id_exchange, $id_user);

    if ($new_admin === $id_user || exchangeRole($db, $id_exchange, $new_admin) === null) {
        echo 6;
        return;
    }

    try {
        $register = $db->update('REL_USER_EXCHANGE', ["role"=>0], "id_exchange = :w_ex AND id_user = :w_user", [':w_ex' => $id_exchange, ':w_user' => $id_user]);
        $register = $db->update('REL_USER_EXCHANGE', ["role"=>1], "id_exchange = :w_ex AND id_user = :w_user", [':w_ex' => $id_exchange, ':w_user' => $new_admin]);
        echo json_encode($register);

    } catch (Exception $e) {
        error_log('giveAdmin: ' . $e->getMessage());
        echo json_encode('error');
    }
}

function editExchange(){
    $id_user = requireLogin();
    if (requestTooLarge()) {
        imageUploadFailed('La imagen pesa demasiado. El máximo es ' . maxImageText() . '.');
        return;
    }
    $data = getData();
    $db = new QueryModel();
    $id_exchange = postInt($data, 'id_exchange');

    requireExchangeAdmin($db, $id_exchange, $id_user);

    $insertData = [
        'name' => $data['name'] ?? '',
        'about' => $data['about'] ?? '',
        'rules' => $data['rules'] ?? '',
        'type_gift' => $data['type_gift'] ?? '',
        'min_price' => $data['min_price'] ?? null,
        'max_price' => $data['max_price'] ?? null,
        'event_date' => $data['event_date'] ?? null,
        'timestamp_update'=>timestamp()
    ];

    if(isset($data['main_question'])){
        $insertData['main_question'] = $data['main_question'];
    }

    if (isset($_FILES['img']) && !empty($_FILES['img']['name'])) {
        $uploadDirectory = __DIR__ . '/../../assets/img/exchanges/';
        $newFileName = uploadImage($_FILES['img'], $uploadDirectory, "gr" . $id_user . datetime());
        if (!$newFileName) {
            imageUploadFailed();
            return;
        }

        if ($newFileName) {
            $existimg = $db->query('SELECT img FROM REG_EXCHANGES WHERE id = :id', [':id' => $id_exchange]);
            if (!empty($existimg[0]['img'])) {
                deleteFile($uploadDirectory . $existimg[0]['img']);
            }
            $insertData['img'] = $newFileName;
        }
    }

    $res = $db->update('REG_EXCHANGES', $insertData, 'id = :w_id', [':w_id' => $id_exchange]);

    if($res){
        echo json_encode($res);
    }else{
        echo json_encode("Error");
    }
}

function newWantGift(){
    $id_user = requireLogin();
    $data = getData();
    $db = new QueryModel();
    $id_exchange = postInt($data, 'id_exchange');

    requireMember($db, $id_exchange, $id_user);

    $insertData = [
        'id_exchange' => $id_exchange,
        'id_user' => $id_user,
        'comment' => $data['comment'] ?? '',
        'timestamp_create'=>timestamp()
    ];

    $res = $db->select('REG_WISHGIFTS', 'id_exchange = :w_ex AND id_user = :w_user', [':w_ex' => $id_exchange, ':w_user' => $id_user]);
    if ($res) {
        $res = $db->update('REG_WISHGIFTS', $insertData, 'id = :w_id', [':w_id' => $res[0]['id']]);
    }else{
        $res = $db->insert('REG_WISHGIFTS', $insertData);
    }

    echo json_encode($res);
}

function deleteWantGift(){
    $id_user = requireLogin();
    $data = getData();
    $id_comm = postInt($data, 'id_comm');
    $db = new QueryModel();

    try {
        $register = $db->delete('REG_WISHGIFTS', 'id = :w_id AND id_user = :w_user', [':w_id' => $id_comm, ':w_user' => $id_user]);
        echo json_encode($register);

    } catch (Exception $e) {
        error_log('deleteWantGift: ' . $e->getMessage());
        echo json_encode('error');
    }
}

function updateWantGift(){
    $id_user = requireLogin();
    $data = getData();
    $db = new QueryModel();
    $id = postInt($data, 'id_exchange');
    if ($id_user) {
        $wantGiftYou = $db->query("SELECT w.*,u.username,u.img_profile FROM REG_WISHGIFTS w LEFT JOIN SYS_USER u ON w.id_user = u.id WHERE w.id_user = :id_user AND w.id_exchange = :id",[":id_user"=>$id_user,":id"=>$id]);

        $html = "";

        if ($wantGiftYou) {
                $html .= '<div class="w-100">
                    <div class="d-flex gap-2">
                        <div>
                            <div class="img-user">
                                <a href="user?id='.(int)$wantGiftYou[0]['id_user'].'"><img src="./assets/img/'.($wantGiftYou[0]['img_profile'] ? 'user/img-profile/' . e($wantGiftYou[0]['img_profile']) : 'system/defaultimgsq.webp').'" alt="image profile" onerror="this.src = \'./assets/img/system/defaultimgsq.webp\'"></a>
                            </div>
                        </div>
                        <div class="d-flex flex-column w-100">
                            <div class="d-flex justify-content-between">
                                <span class="user-name d-flex gap-1 flex-column flex-md-row">
                                    <a href="user?id='.(int)$wantGiftYou[0]['id_user'].'">'.e($wantGiftYou[0]['username']).'</a> <span class="ms-0 ms-md-2 text-secondary relativedate">'.e($wantGiftYou[0]['timestamp_create']).'</span>
                                </span>
                                <span>
                                    <a class="text-danger cursor-pointer" data-bs-toggle="modal" data-bs-target="#confirmDeleteWantGift" onclick="deleteWantGift('.(int)$wantGiftYou[0]['id'].')"><i class="fa-solid fa-trash"></i></a>
                                </span>
                            </div>
                            <span class="py-2 p-md-2">'.e($wantGiftYou[0]['comment']).'</span>
                        </div>
                    </div>
                </div>';
        }else{
                $html .= '<p>Aún no has agregado ninguna respuesta</p>';
        }
        echo json_encode($html);
    }
}

function newContact(){
    $id_user = requireLogin();
    $data = getData();
    $db = new QueryModel();
    $id_exchange = postInt($data, 'id_exchange');

    requireExchangeAdmin($db, $id_exchange, $id_user);

    $insertData = [
        'name' => $data['name'] ?? '',
        'email' => $data['email'] ?? '',
        'note' => $data['note'] ?? '',
        'wantgift' => $data['wantgift'] ?? '',
        'id_exchange'=> $id_exchange,
        'id_user' => $id_user,
        'timestamp_create'=>timestamp()
    ];

    $res = $db->insert('REG_CONTACTS', $insertData);

    echo json_encode($res);
}

function resultContact(){
    $id_user = requireLogin();
    $data = getData();
    $db = new QueryModel();
    $id = postInt($data, 'id');
    $id_exchange = postInt($data, 'id_exchange');

    requireExchangeAdmin($db, $id_exchange, $id_user);

    $res = $db->query('SELECT r.type_result,
        CASE
            WHEN r.type_result = "USER" THEN u.username
            WHEN r.type_result = "CONTACT" THEN c.name
        END AS result_name,
        CASE
            WHEN r.type_result = "USER" THEN NULL
            WHEN r.type_result = "CONTACT" THEN c.note
        END AS result_note,
        CASE
            WHEN r.type_result = "USER" THEN w.comment
            WHEN r.type_result = "CONTACT" THEN c.wantgift
        END AS result_comment
     FROM REL_RESULT_RAFFLE r
     LEFT JOIN SYS_USER u ON r.id_result = u.id AND r.type_result = "USER"
     LEFT JOIN REG_CONTACTS c ON r.id_result = c.id AND r.type_result = "CONTACT"
     LEFT JOIN REG_WISHGIFTS w ON r.id_result = w.id_user AND r.type_result = "USER" AND w.id_exchange = :id_exchange
     WHERE r.id_user = :id AND r.type_user = "CONTACT" AND r.id_exchange = :id_exchange',[':id'=>$id,':id_exchange'=> $id_exchange]);

    echo json_encode($res);
}

function deleteContact(){
    $id_user = requireLogin();
    $data = getData();
    $id_contact = postInt($data, 'id_contact');
    $db = new QueryModel();

    $contact = $db->query('SELECT id_exchange FROM REG_CONTACTS WHERE id = :id', [':id' => $id_contact]);
    if (!$contact) {
        echo 6;
        return;
    }

    requireExchangeAdmin($db, (int) $contact[0]['id_exchange'], $id_user);

    try {
        $register = $db->delete('REG_CONTACTS', 'id = :w_id', [':w_id' => $id_contact]);
        echo json_encode($register);

    } catch (Exception $e) {
        error_log('deleteContact: ' . $e->getMessage());
        echo json_encode('error');
    }
}

function makeRaffle(){
    $id_user = requireLogin();
    $data = getData();
    $id_exchange = postInt($data, 'id_exchange');
    $db = new QueryModel();

    requireExchangeAdmin($db, $id_exchange, $id_user);

    $exchange = $db->select('REG_EXCHANGES', 'id = :w_id', [':w_id' => $id_exchange]);
    if (!$exchange) {
        echo 6;
        return;
    }
    if (!empty($exchange[0]['drawn_on'])) {
        // Ya se hizo el sorteo, no se vuelve a hacer
        echo 9;
        return;
    }
    $admin_participates = $exchange[0]['admin_participates'];

    if ($admin_participates == 1) {
        $users = $db->query('SELECT id_user AS id,"USER" AS type FROM REL_USER_EXCHANGE WHERE id_exchange = :id_exchange', [':id_exchange' => $id_exchange]);
    } else {
        $users = $db->query('SELECT id_user AS id,"USER" AS type FROM REL_USER_EXCHANGE WHERE id_exchange = :id_exchange AND role = 0', [':id_exchange' => $id_exchange]);
    }

    $contacts = $db->query('SELECT id,"CONTACT" AS type FROM REG_CONTACTS WHERE id_exchange = :id_exchange', [':id_exchange' => $id_exchange]);

    $participantes = array_merge($users, $contacts);

    if (count($participantes) > 2) {

        $resultRaffle = doRaffle($participantes);

        try {
            foreach ($resultRaffle as $key => $value) {
                $insertData = [
                    'id_exchange'=> $id_exchange,
                    'id_user' => $value['id'],
                    'type_user' => $value['type'],
                    'id_result' => $value['result'],
                    'type_result' => $value['result_type'],
                    'timestamp_create' => timestamp()
                ];

                $db->insert('REL_RESULT_RAFFLE', $insertData);
            }

            $update = $db->update('REG_EXCHANGES', ['drawn_on' => timestamp()], 'id = :w_id', [':w_id' => $id_exchange]);

            echo json_encode($update);

        } catch (Exception $e) {
            error_log('makeRaffle: ' . $e->getMessage());
            echo json_encode('error');
        }

    } else {
        echo 7;
    }
}

function viewResultsRaffle(){
    $id_user = requireLogin();
    $data = getData();
    $id_exchange = postInt($data, 'id_exchange');
    $db = new QueryModel();

    requireExchangeAdmin($db, $id_exchange, $id_user);

    // Solo si el intercambio permite que el admin vea los resultados
    $exchange = $db->query('SELECT admin_view_raffle FROM REG_EXCHANGES WHERE id = :id', [':id' => $id_exchange]);
    if (empty($exchange[0]['admin_view_raffle'])) {
        echo 6;
        return;
    }

    $resultRaffle = $db->query("SELECT r.id_user,r.id_result,r.type_user,r.type_result,
                                CASE
                                    WHEN r.type_user = 'USER' THEN us.username
                                    WHEN r.type_user = 'CONTACT' THEN co.name
                                END AS user_name,
                                CASE
                                    WHEN r.type_result = 'USER' THEN u.username
                                    WHEN r.type_result = 'CONTACT' THEN c.name
                                END AS result_name
                                FROM REL_RESULT_RAFFLE r
                                LEFT JOIN SYS_USER u ON r.id_result = u.id AND r.type_result = 'USER'
                                LEFT JOIN REG_CONTACTS c ON r.id_result = c.id AND r.type_result = 'CONTACT'
                                LEFT JOIN SYS_USER us ON r.id_user = us.id AND r.type_user = 'USER'
                                LEFT JOIN REG_CONTACTS co ON r.id_user = co.id AND r.type_user = 'CONTACT'
                                WHERE r.id_exchange = :id_exchange
                                ",[':id_exchange'=>$id_exchange]);
    echo json_encode($resultRaffle);

}

function sendResultsByEmail(){
    $id_user = requireLogin();
    $data = getData();
    $id_exchange = postInt($data, 'id_exchange');
    $db = new QueryModel();

    if (exchangeRole($db, $id_exchange, $id_user) === 1) {
        try {
            $exchange = $db->query('SELECT name,main_question FROM REG_EXCHANGES WHERE id = :id_exchange', [':id_exchange' => $id_exchange]);

            $dataRaffle = $db->query("SELECT r.id_result,r.type_result,
                                            CASE 
                                                WHEN r.type_result = 'USER' THEN u.username
                                                WHEN r.type_result = 'CONTACT' THEN c.name
                                            END AS result_name,
                                            CASE 
                                                WHEN r.type_result = 'USER' THEN NULL
                                                WHEN r.type_result = 'CONTACT' THEN c.note
                                            END AS result_note,
                                            CASE 
                                                WHEN r.type_result = 'USER' THEN w.comment
                                                WHEN r.type_result = 'CONTACT' THEN c.wantgift
                                            END AS result_comment,
                                            CASE 
                                                WHEN r.type_user = 'USER' THEN us.email
                                                WHEN r.type_user = 'CONTACT' THEN cs.email
                                            END AS user_email,
                                            CASE 
                                                WHEN r.type_user = 'USER' THEN us.username
                                                WHEN r.type_user = 'CONTACT' THEN cs.name
                                            END AS user_name
                                        FROM REL_RESULT_RAFFLE r
                                        LEFT JOIN SYS_USER u ON r.id_result = u.id AND r.type_result = 'USER'
                                        LEFT JOIN SYS_USER us ON r.id_user = us.id AND r.type_user = 'USER'
                                        LEFT JOIN REG_CONTACTS c ON r.id_result = c.id AND r.type_result = 'CONTACT'
                                        LEFT JOIN REG_CONTACTS cs ON r.id_user = cs.id AND r.type_user = 'CONTACT'
                                        LEFT JOIN REG_WISHGIFTS w ON r.id_result = w.id_user AND r.type_result = 'USER' AND w.id_exchange = :id_exchange
                                        WHERE r.id_exchange = :id_exchange
                                        ", [':id_exchange'=>$id_exchange]);        

            require_once __DIR__ . '/../resources/email.php';
            foreach ($dataRaffle as $value) {
                $content = "<strong>Te ha tocado regalar a:</strong> " . e($value['result_name']) . '<br> <strong>y su respuesta a "' . e($exchange[0]['main_question']) . '"<br>fue:</strong> ' . nl2br(e($value['result_comment'])) . '<br><br><strong>Notas:</strong> ' . nl2br(e($value['result_note']));

                if ($value['user_email']) {
                    $sendemail = sendEmailSMTP('admin@giftingrabbit.theblux.com', 'Gifting Rabbit', $value['user_email'], $value['user_name'], "Resultados del intercambio: " . $exchange[0]['name'], "Ha habido un error", ["host" => HOST_EMAIL, "username" => CONTACT_EMAIL, "password" => PASSWORD_EMAIL, "port" => PORT_EMAIL], ['title' => 'Resultados del intercambio: ' . e($exchange[0]['name']), 'content' => $content]);
                }
            }
            

            $update = $db->update('REG_EXCHANGES', ['send_emails' => timestamp()], 'id = :w_id', [':w_id' => $id_exchange]);

            if($update){
                echo 1;
            }else{
                echo 0;
            }

        } catch (Exception $e) {
            error_log('sendResultsByEmail: ' . $e->getMessage());
            echo json_encode('error');
        }
    }else{
        echo 6;
    }
    
}

function entranceLock(){
    $id_user = requireLogin();
    $data = getData();
    $id_exchange = postInt($data, 'id_exchange');
    $db = new QueryModel();

    requireExchangeAdmin($db, $id_exchange, $id_user);

    $update = $db->update('REG_EXCHANGES', ['entrance_lock' => 1], 'id = :w_id', [':w_id' => $id_exchange]);
    echo $update;
}

function entranceUnlock(){
    $id_user = requireLogin();
    $data = getData();
    $id_exchange = postInt($data, 'id_exchange');
    $db = new QueryModel();

    requireExchangeAdmin($db, $id_exchange, $id_user);

    $update = $db->update('REG_EXCHANGES', ['entrance_lock' => 0], 'id = :w_id', [':w_id' => $id_exchange]);
    echo $update;
}

/*------------------------------------*/
function timestamp(){
    return gmdate('Y-m-d H:i:s');
}

function datetime(){
    return gmdate('YmdHis') . bin2hex(random_bytes(3));
}

function generateShortCode($groupId) {
    return substr(bin2hex(random_bytes(8)), 0, 8);
}

function deleteFile($filePath) {
    $dir = dirname($filePath);
    $name = basename((string) $filePath);
    if ($name === '' || $name === '.' || $name === '..') {
        return false;
    }
    $path = $dir . '/' . $name;
    if (is_file($path)) {
        return unlink($path);
    }
    return false;
}

/*-------- Acciones --------*/

function reducirTexto($texto, $longitudMaxima) {
    $texto = strip_tags($texto ?? '');
    if (strlen($texto) > $longitudMaxima) {
        $textoReducido = substr($texto, 0, $longitudMaxima) . "[...]";
    } else {
        $textoReducido = $texto;
    }

    return $textoReducido;
}


function doRaffle($users){
    $randomKeys = array_keys($users);
    shuffle($randomKeys);
    $resultRaffle = $users;

    foreach ($users as $key => $value) {

        while ($randomKeys[$key] == $key) {
            shuffle($randomKeys);
        }

        if(isset($resultRaffle[$randomKeys[$key]])){
            $resultRaffle[$key]['result'] = $resultRaffle[$randomKeys[$key]]['id'];
            $resultRaffle[$key]['result_type'] = $resultRaffle[$randomKeys[$key]]['type'];
            $randomKeys[$key] = null;
        }else{
            return doRaffle($users);
        }

    }
    
    return $resultRaffle;
}




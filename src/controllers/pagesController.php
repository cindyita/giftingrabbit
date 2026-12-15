<?php
require_once "./src/models/queryModel.php";
require_once "./src/models/exchangeData.php";
class PagesController
{
    private $queryModel;
    private $styles;
    private $scripts;

    /**
     * Constructor de la clase PagesController.
     * Crea una instancia del modelo QueryModel.
     */
    public function __construct() {
        $this->queryModel = new QueryModel();
        $this->styles = [];
        $this->scripts = [];
    }

    public function getStyles() {
        return $this->styles;
    }

    public function updateStyles($data) {
        $this->styles = $data;
    }

    public function getScripts() {
        return $this->scripts;
    }

    public function updateScripts($data) {
        $this->scripts = $data;
    }

    /**
     * Revisar si hay una sesión
     */
    public static function checkSession() {
        $acceptPages = array("");
        $currentPage = isset($_GET['page']) ? $_GET['page'] : 1;
        if (!in_array($currentPage, $acceptPages)) {

            if (!isset($_SESSION['status_login'])) {

                header('Location: login');
                exit();
            }
        }

    }

    public function topHTML() {
        $styles = $this->styles;
        require_once "./src/views/layouts/headerLayout.php";
    }

    public function bottomHTML() { 
        $scripts = $this->scripts;
        require_once "./src/views/layouts/footerLayout.php";
    }

    public static function menuHTML() {   
        require_once "./src/views/layouts/menuLayout.php";
    }

    /**
     * Shows home
     */
    public static function index() {
        require_once "./src/views/pages/index.php";
    }

    /**
     * Check and shows login page
     */
    public static function login() {   
        if (isset($_SESSION['user_id'])) {

            header('Location: home');
            exit();
        }else{
            require_once "./src/views/pages/login.php";
        }
    }

    /**
     * Check and shows sign up page
     */
    public static function signup() {   
        if (isset($_SESSION['user_id'])) {

            header('Location: home');
            exit();
        }else{
            require_once "./src/views/pages/signup.php";
        }
    }

    /**
     * Logout session
     */
    public static function logout() {   
        echo "Signing out... Redirecting...";
        if (isset($_COOKIE[session_name()])) {
            setcookie(session_name(), '', time() - 42000, '/');
        }
        session_destroy();
        header('Location: login');
        exit();
    }

    /**
     * Shows forgotpassword
     */
    public static function forgotpassword() {
        require_once "./src/views/pages/forgotpassword.php";
    }

    /**
     * Shows recover password
     */
    public static function recoverpass() {
        $db = new QueryModel();
        $token = $_GET['token'] ?? '';
        $tokens = $db->query("SELECT id_user,expiration_date FROM REG_TOKENS WHERE token = :token", [":token" => md5($token)]);

        date_default_timezone_set('UTC');

        if ($tokens && $tokens[0]['expiration_date'] >= date("Y-m-d H:i:s")) {
            require_once "./src/views/pages/recoverpass.php";
        } else if(!$tokens) {
            echo '<div class="main"><div class="white-box d-flex justify-content-center align-items-center"><p>El token ya se ha utilizado.</p></div></div>';
        } else {
            echo '<div class="main"><div class="white-box d-flex justify-content-center align-items-center"><p>El token ha expirado.</p></div></div>';
        }
    }


    /**
     * Shows home
     */
    public static function home() {
        self::checkSession();
        $db = new QueryModel();
        $exchanges_user = getUserExchanges($db, $_SESSION['userdata']['id']);
        require_once "./src/views/pages/home.php";
    }
    
    /**
     * Shows profile page
     */
    public static function myprofile() {
        self::checkSession();
        $db = new QueryModel();
        if(!empty($_SESSION['userdata']['id'])){
            $id = $_SESSION['userdata']['id'];
            $user = $db->query("SELECT u.* FROM SYS_USER u WHERE u.id = :id",[":id"=>$id]);
            $user = $user[0] ?? null;
            unset($user['password']);
            require_once "./src/views/pages/myprofile.php";
        }else{
            header('Location: login');
        }
    }

    /**
     * Shows settings page
     */
    public static function settings() {
        self::checkSession();
        $db = new QueryModel();
        if(!empty($_SESSION['userdata']['id'])){
            $id = $_SESSION['userdata']['id'];
            $user = $db->query("SELECT * FROM SYS_USER WHERE id = :id",[":id"=>$id]);
            $user = $user[0] ?? null;
            unset($user['password']);
            require_once "./src/views/pages/settings.php";
        }else{
            header('Location: login');
        }
    }

    /**
     * Shows user page
     */
    public static function user() {
        self::checkSession();
        $db = new QueryModel();
        $id = (int) ($_GET['id'] ?? 0);
        if($id){
            $user = $db->query("SELECT u.* FROM SYS_USER u WHERE u.id = :id",[":id"=>$id]);
            $user = $user[0] ?? null;
            if (!$user) {
                self::error404();
                return;
            }
            unset($user['password'], $user['email']);
            require_once "./src/views/pages/user.php";
        }else{
            header('Location: home');
        }
    }

    /**
     * Shows exchange page
     */
    public static function exchange() {
        self::checkSession();
        $db = new QueryModel();
        if(empty($_GET['id'])){
            echo "Link inválido";
        }else{
            $id = (int) $_GET['id'];
            $id_user = $_SESSION['userdata']['id'] ?? null;
            $detail = getExchangeDetail($db, $id, $id_user);
            if($detail){
                extract($detail);
                require_once "./src/views/pages/exchange.php";
            }else{
                echo "No puedes ver esta página";
            }    
        }
        
    }

    /**
     * CONDITIONS PAGES
     */
    public static function termsandconditions() {
        require_once "./src/views/pages/termsandconditions.php";
    }
    public static function privacypolicy() {
        require_once "./src/views/pages/privacypolicy.php";
    }
    public static function useofcookies() {
        require_once "./src/views/pages/useofcookies.php";
    }
    public static function about() {
        require_once "./src/views/pages/about.php";
    }

    /**
     * Shows contact page
     */
    public static function contact() {
        require_once "./src/views/pages/contact.php";
    }

    /**
     * Shows tutorials page
     */
    public static function tutorials() {
        require_once "./src/views/pages/tutorials.php";
    }

    /**
     * Página para descargar la app de Android.
     * El APK va en downloads/giftingrabbit.apk; si no existe, la página muestra "Muy pronto".
     */
    public static function app() {
        $apk = self::apkInfo();
        require_once "./src/views/pages/app.php";
    }

    public static function apkInfo() {
        $path = './downloads/giftingrabbit.apk';
        if (!is_file($path)) {
            return null;
        }
        $mtime = filemtime($path);

        // El SHA-256 se guarda junto al archivo para no recalcularlo en cada visita
        $hashFile = $path . '.sha256';
        $sha256 = null;
        if (is_file($hashFile) && filemtime($hashFile) >= $mtime) {
            $sha256 = trim((string) file_get_contents($hashFile));
        }
        if (!$sha256) {
            $sha256 = hash_file('sha256', $path);
            @file_put_contents($hashFile, $sha256);
        }

        return [
            'url' => 'downloads/giftingrabbit.apk?v=' . $mtime,
            'size' => number_format(filesize($path) / 1048576, 1),
            'date' => date('d/m/Y', $mtime),
            'sha256' => $sha256,
        ];
    }

    /**
     * Muestra la página de error 404 (página no encontrada).
     */
    public static function error404() {
        require_once "./src/views/pages/error404.php";
    }
    
}

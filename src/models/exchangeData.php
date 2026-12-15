<?php
/**
 * Consultas de lectura compartidas por las páginas web (pagesController) y la API móvil.
 */

function getUserExchanges($db, $id_user) {
    return $db->query("SELECT e.*,r.* FROM REL_USER_EXCHANGE r JOIN VIEW_EXCHANGES e ON r.id_exchange = e.id WHERE r.id_user = :id_user", [":id_user" => $id_user]);
}

/**
 * Usuario por id. Con $public = true se quita también el correo.
 */
function getUserById($db, $id, $public = false) {
    $user = $db->query("SELECT u.*, r.name AS rol FROM SYS_USER u LEFT JOIN SYS_ROL r ON u.id_rol = r.id WHERE u.id = :id", [":id" => $id]);
    $user = $user[0] ?? null;
    if ($user) {
        unset($user['password']);
        if ($public) {
            unset($user['email']);
        }
    }
    return $user;
}

function getExchangeComments($db, $id_exchange) {
    return $db->query("SELECT c.*, u.username, u.img_profile 
                FROM REG_COMMENTS c 
                LEFT JOIN SYS_USER u ON c.id_user = u.id 
                WHERE c.id_exchange = :id_exchange
                ORDER BY c.timestamp_create DESC", [":id_exchange" => $id_exchange]);
}

function getMyWishGift($db, $id_exchange, $id_user) {
    return $db->query("SELECT w.*,u.username,u.img_profile FROM REG_WISHGIFTS w LEFT JOIN SYS_USER u ON w.id_user = u.id WHERE w.id_user = :id_user AND w.id_exchange = :id", [":id_user" => $id_user, ":id" => $id_exchange]);
}

/**
 * Todo lo que muestra la página de un intercambio.
 * Devuelve null si el usuario no pertenece al intercambio.
 */
function getExchangeDetail($db, $id, $id_user) {
    $access = $db->query("SELECT role FROM REL_USER_EXCHANGE WHERE id_exchange = :id AND id_user = :id_user", [":id" => $id, ":id_user" => $id_user]);
    if (!$access) {
        return null;
    }

    $exchange = $db->query("SELECT e.*,u.username username_create,us.username username_admin FROM VIEW_EXCHANGES e LEFT JOIN SYS_USER u ON e.id_user = u.id LEFT JOIN SYS_USER us ON e.id_admin = us.id WHERE e.id = :id", [":id" => $id])[0] ?? [];
    $users = $db->query("SELECT e.*,u.username,u.img_profile FROM REL_USER_EXCHANGE e LEFT JOIN SYS_USER u ON e.id_user = u.id WHERE e.id_exchange = :id", [":id" => $id]);

    $isAdmin = ($access[0]['role'] ?? null) == 1;

    // Todos ven los nombres de los contactos; correo, notas y deseo solo el admin
    $contacts = $isAdmin
        ? $db->query("SELECT * FROM REG_CONTACTS WHERE id_exchange = :id", [":id" => $id])
        : $db->query("SELECT id, name FROM REG_CONTACTS WHERE id_exchange = :id", [":id" => $id]);

    $comments = getExchangeComments($db, $id);
    $wantGiftYou = getMyWishGift($db, $id, $id_user);

    if ($isAdmin && ($exchange['admin_participates'] ?? null) == 0) {
        $wantGiftAll = $db->query("SELECT w.*,u.username,u.img_profile FROM REG_WISHGIFTS w LEFT JOIN SYS_USER u ON w.id_user = u.id WHERE w.id_exchange = :id", [":id" => $id]);
    } else {
        $wantGiftAll = 0;
    }

    $wantGiftNames = $db->query("SELECT u.username FROM REG_WISHGIFTS w LEFT JOIN SYS_USER u ON w.id_user = u.id WHERE w.id_exchange = :id GROUP BY u.username", [":id" => $id]);
    $usersNotInWantGifts = $db->query("SELECT DISTINCT u.username 
            FROM REL_USER_EXCHANGE e 
            LEFT JOIN SYS_USER u ON e.id_user = u.id 
            WHERE e.id_exchange = :id 
            AND u.username NOT IN (
                SELECT DISTINCT u.username 
                FROM REG_WISHGIFTS w 
                LEFT JOIN SYS_USER u ON w.id_user = u.id 
                WHERE w.id_exchange = :id)", [":id" => $id]);

    $resultRaffle = null;
    if (!empty($exchange['drawn_on'])) {
        $resultRaffle = $db->query("SELECT r.id_result,r.type_result,
                                        CASE 
                                            WHEN r.type_result = 'USER' THEN u.username
                                            WHEN r.type_result = 'CONTACT' THEN c.name
                                        END AS result_name,
                                        CASE 
                                            WHEN r.type_result = 'USER' THEN u.img_profile
                                            WHEN r.type_result = 'CONTACT' THEN NULL
                                        END AS result_profile,
                                        CASE 
                                            WHEN r.type_result = 'USER' THEN NULL
                                            WHEN r.type_result = 'CONTACT' THEN c.note
                                        END AS result_note,
                                        CASE 
                                            WHEN r.type_result = 'USER' THEN w.comment
                                            WHEN r.type_result = 'CONTACT' THEN c.wantgift
                                        END AS result_comment
                                    FROM REL_RESULT_RAFFLE r
                                    LEFT JOIN SYS_USER u ON r.id_result = u.id AND r.type_result = 'USER'
                                    LEFT JOIN REG_CONTACTS c ON r.id_result = c.id AND r.type_result = 'CONTACT'
                                    LEFT JOIN REG_WISHGIFTS w ON r.id_result = w.id_user AND r.type_result = 'USER' AND w.id_exchange = :id_exchange
                                    WHERE r.type_user = 'USER' AND r.id_user = :id_user AND r.id_exchange = :id_exchange
                        ", [":id_user" => $id_user, ':id_exchange' => $id])[0] ?? [];
    }

    return compact('access', 'exchange', 'users', 'contacts', 'comments', 'wantGiftYou', 'wantGiftAll', 'wantGiftNames', 'usersNotInWantGifts', 'resultRaffle');
}

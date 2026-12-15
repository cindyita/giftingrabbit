<div class="main">

    <div class="my-3 d-flex justify-content-between align-items-center">
        <div>
            <a class="button-secondary" href="home"><i class="fa-solid fa-arrow-left"></i> Regresar a la lista</a>
        </div>
        <div class="d-flex gap-2">
            <div>
                <?php if ($exchange['id_admin'] == $id_user) { ?>
                <button class="button-secondary" data-bs-toggle="modal" data-bs-target="#editExchange">Editar <i class="fa-solid fa-pen-to-square"></i></button>
                    <?php if ($exchange['drawn_on'] && $exchange['admin_view_raffle'] == 1) { ?>
                        <button class="button-primary" data-bs-toggle="modal" data-bs-target="#viewResultsRaffle" onclick="viewResultsRaffle(<?php echo (int)$id; ?>)">Ver resultados <i class="fa-solid fa-file-lines"></i></button>
                    <?php }
                } ?>
            </div>
            <div>
                <?php if ($exchange['entrance_lock'] && $exchange['id_admin'] == $id_user) { ?>
                    <button title="Entradas bloqueadas" class="button-secondary text-warning" data-bs-toggle="modal" data-bs-target="#entranceUnlock"><i class="fa-solid fa-lock"></i></button>
                <?php } else if(!$exchange['entrance_lock'] && $exchange['id_admin'] == $id_user) { ?>
                    <button title="Entradas desbloqueadas" class="button-secondary" data-bs-toggle="modal" data-bs-target="#entranceLock"><i class="fa-solid fa-lock-open"></i></button>
                <?php } ?>
            </div>
        </div>
    </div>

    <div class="content-3-boxes">

        <div class="w25-1 d-flex flex-column gap-4">
            <div class="white-box">
                <div class="d-flex justify-content-between mb-2">
                    <h4 class="page-title"><?php echo e($exchange['name']); ?></h4>
                </div>
                <div class="mb-3">
                    <div class="img">
                        <img src="./assets/img/exchanges/<?php echo e($exchange['img']); ?>" onerror="this.src = './assets/img/system/defaultimg.webp'" loading="lazy">
                    </div>
                </div>

                <?php if($exchange['drawn_on']){ ?>
                    <hr>
                    <div>
                        <h6 class="text-danger">Se ha realizado el sorteo:</h6>
                        <p class="relativedate"><?php echo e($exchange['drawn_on']); ?></p>
                    </div>
                    <hr>
                <?php } ?>

                <div class="mb-2">
                    <h6>Código:</h6>
                    <button class="button-secondary" onclick="copyToClipboard(<?php echo jsArg($exchange['code']) ?>)" title="Da click para copiar el código"><?php echo e($exchange['code']); ?></button>
                </div>

                <div>
                    <h6>Fecha del evento:</h6>
                    <p class="dateFormat"><?php echo e($exchange['event_date']); ?></p>
                </div>

                <div class="d-flex gap-3 mt-3">
                    <?php if ($exchange['min_price']) { ?>
                    <div>
                        <h6>Precio mínimo:</h6>
                        <p>$<?php echo e($exchange['min_price']); ?></p>
                    </div>
                    <?php } if ($exchange['max_price']) { ?>
                    <div>
                        <h6>Precio máximo:</h6>
                        <p>$<?php echo e($exchange['max_price']); ?></p>
                    </div>
                    <?php } ?>
                </div>
                <?php if ($exchange['type_gift']) { ?>
                    <div>
                        <h6>Tipo de regalo:</h6>
                        <p><?php echo e($exchange['type_gift']); ?></p>
                    </div>
                <?php } ?>

                <div>
                    <h6>Características:</h6>
                    <p><?php if ($exchange['admin_participates']) {
                        echo "[El admin participa en la dinámica]";
                    }else{
                        echo "[El admin no participa en la dinámica]";
                    } ?></p>
                    <p><?php if ($exchange['admin_view_raffle']) {
                        echo "[El admin puede ver los resultados]";
                    }else{
                        echo "[El admin no puede ver los resultados]";
                    } ?></p>
                </div>

                <div>
                    <h6>Creado por:</h6>
                    <p><a href="user?id=<?php echo e($exchange['id_user']); ?>"><?php echo e($exchange['username_create']); ?></a></p>
                </div>

                <div>
                    <h6>Administrado por:</h6>
                    <p><a href="user?id=<?php echo e($exchange['id_admin']); ?>"><span class="text-warning"><i class="fa-solid fa-crown"></i></span> <?php echo e($exchange['username_admin']); ?></a></p>
                </div>
            </div>
            <?php if ($exchange['id_admin'] == $id_user && !$exchange['drawn_on']) { ?>
            <div class="white-box">
                <div>
                    <button class="button-display" data-bs-toggle="modal" data-bs-target="#makeRaffle"><span>Hacer sorteo <i class="fa-solid fa-dice"></i></span></button>
                </div>
            </div>
            <?php } ?>
        </div>

        <div class="w50 d-flex flex-column gap-4">

            <?php if ($exchange['about']) { ?>
            <div class="white-box">
                <div>
                    <h6>Descripción:</h6>
                    <p><?php echo e($exchange['about']); ?></p>
                </div>
                <?php if ($exchange['rules']) { ?>
                    <br><div>
                        <h6>Reglas:</h6>
                        <div id="viewRules">
                            <?php echo e($exchange['rules']); ?>
                        </div>
                        <!-- <div id="viewRules" class="collapse show">
                            <?php echo e($exchange['rules']); ?>
                        </div> -->
                        <!-- <div class="d-flex"><a class="mt-3 button-min" data-bs-toggle="collapse" data-bs-target="#viewRules" onclick="saveCollapse('viewRules')">Ver reglas</a></div> -->
                    </div>
                <?php } ?>
            </div>
            <?php } ?>

            <div class="white-box">
            
                <div>
                    <h6>Le vas a regalar a:</h6>
                    <div>
                    <?php if($exchange['drawn_on']){ ?>
                        <?php if ($resultRaffle['type_result'] == "USER") { ?>
                        <div class="green-card-min">
                            <div class="d-flex gap-2 align-items-center">
                                <div class="img-user">
                                    <a href="user?id=<?php echo e($resultRaffle['id_result']); ?>"><img src="./assets/img/<?php echo e($resultRaffle['result_profile'] ? 'user/img-profile/' . $resultRaffle['result_profile'] : 'system/defaultimgsq.webp'); ?>" alt="image profile" onerror="this.src = './assets/img/system/defaultimgsq.webp'" loading="lazy"></a>
                                </div>
                                <div>
                                    <strong><?php echo e($resultRaffle['result_name'] ? $resultRaffle['result_name'] : "[Cuenta desconocida]"); ?></strong>
                                </div>
                            </div>
                        </div>
                        <?php } if($resultRaffle['type_result'] == "CONTACT"){ ?>
                                <div class="yellow-card-min">
                                    <div class="d-flex gap-2 align-items-center">
                                        <div>
                                            <a><strong><i class="fa-solid fa-user mx-2"></i> <?php echo e($resultRaffle['result_name'] ? $resultRaffle['result_name'] : "[Persona desconocida]") ?></strong></a>
                                        </div>
                                    </div>
                                </div>
                        <?php } ?>
                        
                    <?php }else{ ?>
                        <p>Aún no se sortea</p>
                    <?php } ?>
                    </div>
                </div>
            </div>

            <div class="white-box d-flex flex-column gap-3">

            <h4><?php echo e($exchange['main_question']); ?></h4>

            <?php if (!$wantGiftAll) { ?>
                <div>
                    <h6 class="mb-3">Respuesta de quien te tocó:</h6>
                    <?php if($exchange['drawn_on']){ ?>
                        <?php if($resultRaffle['type_result'] == "USER"){ ?>
                        <div class="w-100">
                            <div class="d-flex gap-2">
                                <div>
                                    <div class="img-user">
                                        <a href="user?id=<?php echo e($resultRaffle['id_result']); ?>"><img src="./assets/img/<?php echo e($resultRaffle['result_profile'] ? 'user/img-profile/' . $resultRaffle['result_profile'] : 'system/defaultimgsq.webp'); ?>" alt="image profile" onerror="this.src = './assets/img/system/defaultimgsq.webp'" loading="lazy"></a>
                                    </div>
                                </div>
                                <div class="d-flex flex-column w-100">
                                    <div class="d-flex justify-content-between">
                                        <span class="user-name d-flex gap-1 flex-column flex-md-row">
                                            <a href="user?id=<?php echo e($resultRaffle['id_result']); ?>"><?php echo e($resultRaffle['result_name'] ? $resultRaffle['result_name'] : "[Cuenta desconocida]"); ?></a>
                                        </span>
                                    </div>
                                    <span class="py-2 p-md-2"><?php echo e($resultRaffle['result_comment'] ? $resultRaffle['result_comment'] : "-"); ?></span>
                                </div>
                            </div>
                        </div>
                        <?php } ?>
                        <?php if($resultRaffle['type_result'] == "CONTACT"){ ?>
                        <div class="w-100">
                            <div class="d-flex gap-2">
                                <div class="text-warning">
                                    <i class="fa-solid fa-user px-2"></i>
                                </div>
                                <div class="d-flex flex-column w-100">
                                    <div class="d-flex justify-content-between">
                                        <span class="user-name d-flex gap-1 flex-column flex-md-row text-warning">
                                            <a><?php echo e($resultRaffle['result_name'] ? $resultRaffle['result_name'] : "[Persona desconocida]"); ?></a>
                                        </span>
                                    </div>
                                    <span class="py-2 p-md-2"><?php echo e($resultRaffle['result_comment'] ? $resultRaffle['result_comment'] : "-"); ?></span>
                                </div>
                            </div>
                            <h6>Notas del contacto:</h6>
                            <p><?php echo e($resultRaffle['result_note']); ?></p>
                        </div>
                        <?php } ?>
                    <?php }else{ ?>
                        <p>Aún no se sortea</p>
                    <?php } ?>
                </div>
                <hr>
                <div>
                    <h6 class="mb-3">Tu respuesta:</h6>
                    <div id="updateWantGift">
                        <?php if ($wantGiftYou) { ?>
                        <div class="w-100">
                            <div class="d-flex gap-2">
                                <div>
                                    <div class="img-user">
                                        <a href="user?id=<?php echo e($wantGiftYou[0]['id_user']); ?>"><img src="./assets/img/<?php echo e($wantGiftYou[0]['img_profile'] ? 'user/img-profile/' . $wantGiftYou[0]['img_profile'] : 'system/defaultimgsq.webp'); ?>" alt="image profile" onerror="this.src = './assets/img/system/defaultimgsq.webp'" loading="lazy"></a>
                                    </div>
                                </div>
                                <div class="d-flex flex-column w-100">
                                    <div class="d-flex justify-content-between">
                                        <span class="user-name d-flex gap-1 flex-column flex-md-row">
                                            <a href="user?id=<?php echo e($wantGiftYou[0]['id_user']); ?>"><?php echo e($wantGiftYou[0]['username']); ?></a> <span class="ms-0 ms-md-2 text-secondary relativedate"><?php echo e($wantGiftYou[0]['timestamp_create']); ?></span>
                                        </span>
                                        <span>
                                            <a class="text-danger cursor-pointer" data-bs-toggle="modal" data-bs-target="#confirmDeleteWantGift" onclick="deleteWantGift(<?php echo e($wantGiftYou[0]['id']); ?>)"><i class="fa-solid fa-trash"></i></a>
                                        </span>
                                    </div>
                                    <span class="py-2 p-md-2"><?php echo e($wantGiftYou[0]['comment']); ?></span>
                                </div>
                            </div>
                        </div>
                        <?php } else { ?>
                        <p>Aún no has agregado ninguna respuesta</p>
                        <?php } ?>
                    </div>
                </div>
                <?php if(($access[0]['role'] ?? null) == 1){ ?>
                    <hr>
                    <div class="mt-3 d-flex gap-2 align-items-center">
                        <h6>Han agregado respuesta: (<?php echo count($wantGiftNames); ?>)</h6><span class="text-secondary d-flex gap-1 flex-wrap">
                            <?php foreach ($wantGiftNames as $key => $value) {
                                echo '<span class="card px-1">'.e($value['username']) . '</span>';
                                } ?>
                        </span>
                    </div>
                    <div class="mt-2 d-flex gap-2 align-items-center">
                        <h6>Faltan de respuesta: (<?php echo count($usersNotInWantGifts); ?>)</h6><span class="text-secondary d-flex gap-1 flex-wrap">
                            <?php foreach ($usersNotInWantGifts as $key => $value) {
                                echo '<span class="card px-1 text-danger">'.e($value['username']) . '</span>';
                                } ?>
                        </span>
                    </div>
                <?php } ?>
                <hr>

                <div>
                    <h6><?php echo e($exchange['main_question']); ?></h6>
                    <div>
                        <form method="post" id="wantGiftForm">
                            <input type="hidden" name="id_exchange" value="<?php echo (int)$id; ?>">
                            <textarea class="form-control" name="comment" id="wantGift_comment" rows="3" placeholder="Tu respuesta solo la verá la persona que te va a regalar"></textarea>
                            <div class="d-flex justify-content-end">
                                <button class="button-primary mt-2">Enviar</button>
                            </div>
                        </form>
                    </div>
                </div>
                <?php }else{ ?>
                    <div>
                        <h6><?php echo e($exchange['main_question']); ?></h6>
                        <h6>Respuestas:</h6>
                        <div id="updateWantGift">
                            <?php foreach ($wantGiftAll as $key => $value) { ?>
                            <div class="w-100">
                                <div class="d-flex gap-2">
                                    <div>
                                        <div class="img-user">
                                            <a href="user?id=<?php echo e($value['id_user']); ?>"><img src="./assets/img/<?php echo e($value['img_profile'] ? 'user/img-profile/' . $value['img_profile'] : 'system/defaultimgsq.webp'); ?>" alt="image profile" onerror="this.src = './assets/img/system/defaultimgsq.webp'" loading="lazy"></a>
                                        </div>
                                    </div>
                                    <div class="d-flex flex-column w-100">
                                        <div class="d-flex justify-content-between">
                                            <span class="user-name d-flex gap-1 flex-column flex-md-row">
                                                <a href="user?id=1"><?php echo e($value['username']); ?></a> <span class="ms-0 ms-md-2 text-secondary relativedate"><?php echo e($value['timestamp_create']); ?></span>
                                            </span>
                                            <span>
                                                <a class="text-danger cursor-pointer" data-bs-toggle="modal" data-bs-target="#confirmDeleteWantGift" onclick="deleteWantGift(<?php echo e($value['id']); ?>)"><i class="fa-solid fa-trash"></i></a>
                                            </span>
                                        </div>
                                        <span class="py-2 p-md-2"><?php echo e($value['comment']); ?></span>
                                    </div>
                                </div>
                            </div>
                            <?php } ?>
                        </div>

                    </div>
                <?php } ?>
            </div>

        </div>

        <div class="w50 d-flex flex-column gap-4">

            <?php if ($exchange['id_admin'] == $id_user && $exchange['drawn_on']) { ?>
            <div class="white-box">
                <div class="d-flex flex-column gap-2">
                    <div><button class="button-display" data-bs-toggle="modal" data-bs-target="#sendResultsByEmail"><span>Enviar resultados por email <i class="fa-solid fa-envelope-open-text"></i></span></button></div>
                    <span class="text-secondary" id="send_email_success"></span>
                    <?php if ($exchange['send_emails']) { ?><span class="text-secondary">Emails enviados el: <?php echo e($exchange['send_emails']); ?></span><?php } ?>
                </div>
            </div>
            <?php } ?>
            
            <div class="white-box">

                <h6 class="mb-3">Usuarios que participan: (<?php echo count($users); ?>)</h6>
                <div class="button-min" data-bs-toggle="collapse" data-bs-target="#usersExchangeCollapse">Ver usuarios <i class="fa-solid fa-chevron-down"></i></div>

                <?php if ($exchange['admin_participates'] == 0) {
                    echo "[Admin no participa]";} ?>
                <div class="collapse pt-2" id="usersExchangeCollapse">
                    <div class="d-flex flex-column gap-2">
                    <?php foreach ($users as $key => $value) { ?>
                        <div class="green-card-min">
                            <div class="d-flex gap-2 align-items-center">
                                <div class="img-user">
                                    <a href="user?id=<?php echo e($value['id_user']); ?>"><img src="./assets/img/<?php echo e($value['img_profile'] ? 'user/img-profile/'.$value['img_profile'] : 'system/defaultimgsq.webp'); ?>" alt="image profile" onerror="this.src = './assets/img/system/defaultimgsq.webp'" loading="lazy"></a>
                                </div>
                                <div>   
                                    <a href="user?id=<?php echo e($value['id_user']); ?>"><strong><?php echo e($value['username']); ?> <?php if($value['id_user'] == $exchange['id_admin']){echo '<span class="text-warning"><i class="fa-solid fa-crown"></i></span>';} ?></strong></a>
                                </div>
                            </div>
                            <div class="options">
                                <div class="dropdown">
                                    <a class="btn button-options" data-bs-toggle="dropdown">
                                        <i class="fa-solid fa-ellipsis-vertical"></i>
                                    </a>
                                    <ul class="dropdown-menu">
                                        <li><a class="dropdown-item" href="user?id=<?php echo e($value['id_user']); ?>">Ver usuario <i class="fa-solid fa-eye"></i></a></li>
                                        <?php if ($exchange['id_admin'] == $id_user && $id_user != $value['id_user']) { ?>
                                            <li><a class="dropdown-item" data-bs-toggle="modal" data-bs-target="#kickUserExchange" onclick="kickUserExchange(<?php echo (int)$id . ',' . (int)$value['id_user'] . ',' . jsArg($value['username']); ?>)">Sacar del intercambio <i class="fa-solid fa-right-from-bracket"></i></a></li>
                                            <li><a class="dropdown-item text-danger" data-bs-toggle="modal" data-bs-target="#giveAdmin" onclick="giveAdmin(<?php echo (int)$value['id_user'] . ',' . jsArg($value['username']); ?>)">delegar administración <i class="fa-solid fa-handshake"></i></a></li>
                                        <?php } ?>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    <?php } ?>
                    </div>
                </div>
                <hr>
                <h6 class="mb-3 mt-3">Contactos que participan: (<?php echo count($contacts); ?>)</h6>
                <div class="button-min" data-bs-toggle="collapse" data-bs-target="#contactsExchangeCollapse">Ver contactos <i class="fa-solid fa-chevron-down"></i></div>
                <div id="contactsExchangeCollapse" class="collapse pt-2">
                    <div class="d-flex flex-column gap-2">
                    <?php foreach ($contacts as $key => $value) { ?>
                        <div class="yellow-card-min">
                            <div class="d-flex gap-2 align-items-center">
                                <div>
                                    <a <?php if ($exchange['id_admin'] == $id_user) { ?> class="cursor-pointer"  data-bs-toggle="modal" data-bs-target="#viewContact" onclick="viewContact(<?php echo jsArg($value); ?>)" <?php } ?>><strong><i class="fa-solid fa-user mx-2"></i> <?php echo e($value['name']); ?></strong></a>
                                </div>
                            </div>
                            <?php if ($exchange['id_admin'] == $id_user) { ?>
                            <div class="options">
                                <div class="dropdown">
                                    <a class="btn button-options" data-bs-toggle="dropdown">
                                        <i class="fa-solid fa-ellipsis-vertical"></i>
                                    </a>
                                        <ul class="dropdown-menu">
                                            <li><a class="dropdown-item" data-bs-toggle="modal" data-bs-target="#viewContact" onclick="viewContact(<?php echo jsArg($value); ?>)">Ver contacto <i class="fa-solid fa-eye"></i></a></li>
                                            <li><a class="dropdown-item" data-bs-toggle="modal" data-bs-target="#deleteContact" onclick="deleteContact(<?php echo (int)$value['id'] . ',' . jsArg($value['name']); ?>)">Borrar contacto <i class="fa-solid fa-trash"></i></a></li>
                                        </ul>
                                </div>
                            </div>
                            <?php } ?>
                        </div>
                    <?php } ?>
                    </div>
                </div>
                <?php if ($exchange['id_admin'] == $id_user) { ?>
                <div class="mt-3">
                    <button class="button-primary" data-bs-toggle="modal" data-bs-target="#newContact">Agregar contacto</button>
                </div>
                <?php } ?>

            </div>

            <div class="white-box d-flex flex-column gap-3">
                <div>
                    <div>
                        <div class="comments w-100">
                            <h6 class="mb-5">Comentarios: (<?php echo count($comments); ?>)</h6>
                            <div>
                                
                                <div class="d-flex flex-column gap-4 w-100" id="comments-post">
                                    <?php foreach ($comments as $key => $value) { ?>
                                    <div class="w-100">

                                        <div class="d-flex gap-2">
                                            <div>
                                                <div class="img-user">
                                                    <a href="user?id=<?php echo e($value['id_user']); ?>"><img src="./assets/img/<?php echo e($value['img_profile'] ? 'user/img-profile/'.$value['img_profile'] : 'system/defaultimgsq.webp'); ?>" alt="image profile" onerror="this.src = './assets/img/system/defaultimgsq.webp'" loading="lazy"></a>
                                                </div>
                                            </div>
                                            <div class="d-flex flex-column w-100">
                                                <div class="d-flex justify-content-between">
                                                    <span class="user-name d-flex gap-1 flex-column flex-md-row">
                                                        <a href="user?id=<?php echo e($value['id_user']); ?>"><?php echo e($value['username']); ?> <?php if($value['id_user'] == $exchange['id_admin']){echo '<span class="text-warning"><i class="fa-solid fa-crown"></i></span>';} ?></a> <span class="ms-0 ms-md-2 text-secondary relativedate"><?php echo e($value['timestamp_create']); ?></span>
                                                    </span>
                                                    <span>
                                                        <?php if (isset($_SESSION['status_login'])) {
                                                                if ($id_user == $value['id_user'] || $_SESSION['userdata']['id_rol'] <= 2 || $id_user == $exchange['id_admin']) { ?>
                                                                <a class="text-danger cursor-pointer" data-bs-toggle="modal" data-bs-target="#confirmDeleteComment" onclick="deleteComment(<?php echo (int)$value['id_user'] . ',' . (int)$value['id']; ?>)"><i class="fa-solid fa-trash"></i></a>
                                                            <?php }
                                                            } ?>
                                                    </span>
                                                </div>
                                                <span class="py-2 p-md-2"><?php echo e($value['comment']); ?></span>
                                            </div>
                                        </div>

                                    </div>
                                    <?php } ?>
                                </div>

                                <hr>

                                <div>
                                <?php if(isset($_SESSION['status_login'])){ ?>
                                    <form method="post" id="comment">
                                        <div class="mb-3 mt-3">
                                            <input type="hidden" id="id_exchange" name="id_exchange" value="<?php echo (int)$id; ?>">
                                            <label for="comment">Deja un comentario:</label>
                                            <textarea class="form-control" rows="3" id="comment_exchange" name="comment" required></textarea>
                                        </div>
                                        <div class="d-flex justify-content-end"><button type="submit" class="button-primary">Enviar</button></div>
                                    </form>
                                    <?php }else{ ?>
                                        <i><a href="login">Inicia sesión</a> o <a href="signup">Registrate</a> para dejar un comentario</i>
                                    <?php } ?>
                                </div>

                            </div>
                        </div>
                    </div>
                </div>
            </div>

        </div>

    </div>

    

</div>

<!--------------------------------------->
<!------------- Kick user -------------->
<div class="modal" id="kickUserExchange">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">

      <!-- Modal Header -->
      <div class="modal-header">
        <h4 class="modal-title">¿Estás segur@ que quieres expulsar a este miembro del intercambio?</h4>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>

      <!-- Modal body -->
      <div class="modal-body">
        <form method="post" id="kickUserExchangeForm">
            <div class="mb-3 mt-3">
                <label class="form-label" id="kickUserExchange_text"></label>
                <input type="hidden" name="id_user" id="kickUserExchange_id_user">
                <input type="hidden" name="id_exchange" id="kickUserExchange_id_exchange">
            </div>
            <button type="submit" class="button-primary" data-bs-dismiss="modal">Aceptar</button>
        </form>
      </div>

    </div>
  </div>
</div>

<!--------------------------------------->
<!------------- Give admin -------------->
<div class="modal" id="giveAdmin">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">

      <!-- Modal Header -->
      <div class="modal-header">
        <h4 class="modal-title">¿Estás segur@ que quieres delegar la administración del intrcambio a este usuario?</h4>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>

      <!-- Modal body -->
      <div class="modal-body">
        <form method="post" id="giveAdminForm">
            <div class="mb-3 mt-3">
                <label class="form-label" id="giveAdmin_text"></label>
                <input type="hidden" name="id_user" id="giveAdmin_id_user">
                <input type="hidden" name="id_exchange" value="<?php echo (int)$id; ?>">
            </div>
            <button type="submit" class="button-primary" data-bs-dismiss="modal">Aceptar</button>
        </form>
      </div>

    </div>
  </div>
</div>

<!--------------------------------------->
<!------------- Confirm delete -------------->
<div class="modal" id="confirmDeleteComment">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">

      <!-- Modal Header -->
      <div class="modal-header">
        <h4 class="modal-title">¿Segur@ que quieres borrar este comentario?</h4>
        <a type="button" class="button-close" data-bs-dismiss="modal">
            <i class="fa-solid fa-xmark"></i>
        </a>
      </div>

      <!-- Modal body -->
      <div class="modal-body">
        <form id="deleteComment" method="post">
            <input type="hidden" name="id_user" id="delete-iduser">
            <input type="hidden" name="id_comm" id="delete-idcomm">
            <button type="submit" class="button-primary" data-bs-dismiss="modal">Confirmar</button>
        </form>
      </div>

    </div>
  </div>
</div>


<!--------------------------------------->
<!------------- edit exchange ------------>
<div class="modal" id="editExchange">
  <div class="modal-dialog modal-dialog-centered modal-lg">
    <div class="modal-content">

      <!-- Modal Header -->
      <div class="modal-header">
        <h4 class="modal-title">Editar el intercambio</h4>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>

      <!-- Modal body -->
      <div class="modal-body">
        <form method="post" id="editExchangeForm">
            <div class="mb-3 mt-3">
                <div class="content-img">
                    <img src="./assets/img/<?php echo e($exchange['img'] ? 'exchanges/'.$exchange['img'] : 'system/defaultimgsq.webp'); ?>" id="img-exchange-preview" onerror="this.src = './assets/img/system/defaultimg.webp'" class="img" loading="lazy">
                </div>
            </div>
            <div class="mb-3 mt-3">
                <label for="img" class="form-label">Imagen del intercambio:</label>
                <input type="file" class="form-control" id="img" name="img" onchange="handleFileImage(this.files, 'img-exchange-preview')">
            </div>
            <div class="mb-3 mt-3">
                <label for="name" class="form-label">Nombre del intercambio*:</label>
                <input type="text" class="form-control" id="name" placeholder="Ejemplo: Navidad Familia Ayala" name="name" value="<?php echo e($exchange['name']); ?>" required>
            </div>
            <div class="mb-3 mt-3">
                <label for="about" class="form-label">Descripción del intercambio:</label>
                <textarea class="form-control" id="about" placeholder="Opcional, si necesitas dar detalles de la dinámica" name="about"><?php echo e($exchange['about']); ?></textarea>
            </div>
            <div class="mb-3 mt-3">
                <label for="rules" class="form-label">Reglas del intercambio:</label>
                <textarea class="form-control" id="rules" placeholder="Opcional, si hay reglas para la dinámica" name="rules"><?php echo e($exchange['rules']); ?></textarea>
            </div>
            <div class="mb-3 mt-3">
                <label for="type_gift" class="form-label">Tipo de regalo:</label>
                <input type="text" class="form-control" id="type_gift" placeholder="Ejemplo: Físico, digital, de broma, suéteres, etc." name="type_gift" value="<?php echo e($exchange['type_gift']); ?>">
            </div>
            <?php if (!$exchange['drawn_on']) { ?>
            <div class="mb-3 mt-3">
                <label for="main_question" class="form-label">Pregunta central*:</label>
                <input type="text" class="form-control" id="main_question" placeholder="Pregunta default: ¿Qué te gustaría de regalo?" name="main_question" value="<?php echo e($exchange['main_question']); ?>" required>
            </div>
            <?php } ?>
            <div class="mb-3 mt-3">
                <label for="min_price" class="form-label">Precio mínimo:</label>
                <input type="number" pattern="[0-9]+([\.,][0-9]+)?" step="any" class="form-control" id="min_price" placeholder="Opcional, Precio mínimo de regalo" name="min_price" value="<?php echo e($exchange['min_price'] ? $exchange['min_price'] : ""); ?>">
            </div>
            <div class="mb-3 mt-3">
                <label for="max_price" class="form-label">Precio máximo:</label>
                <input type="number" pattern="[0-9]+([\.,][0-9]+)?" step="any" class="form-control" id="max_price" placeholder="Opcional, Precio máximo de regalo" name="max_price" value="<?php echo e($exchange['max_price'] ? $exchange['max_price'] : ""); ?>">
            </div>
            <div class="mb-3 mt-3">
                <label for="event_date" class="form-label">Día del evento*:</label>
                <input type="date" class="form-control" id="event_date" placeholder="Día en que se realizará la dinámica" name="event_date" value="<?php echo e($exchange['event_date']); ?>" required>
            </div>
            <!-- <div class="mb-3 mt-3">
              <label for="admin_participates" class="form-label">¿El admin participa en la dinámica?:</label>
              <select class="form-select" id="admin_participates" name="admin_participates"> 
                  <option value="1" <?php //if ($exchange['admin_participates']) { echo "selected";} ?>>Si</option>
                  <option value="0" <?php //if (!$exchange['admin_participates']) { echo "selected";} ?>>No</option>
              </select>
            </div>
            <div class="mb-3 mt-3">
              <label for="admin_view_raffle" class="form-label">¿El admin podrá ver los resultados?:</label>
              <select class="form-select" id="admin_view_raffle" name="admin_view_raffle">
                  <option value="1" <?php //if ($exchange['admin_view_raffle']) { echo "selected";}; ?>>Si</option>
                  <option value="0" <?php //if (!$exchange['admin_view_raffle']) { echo "selected";}; ?>>No</option>
              </select>
            </div> -->
            <input type="hidden" name="id_exchange" value="<?php echo e($exchange['id']); ?>">
            <button type="submit" class="button-primary">Editar</button>
        </form>
      </div>

    </div>
  </div>
</div>

<!--------------------------------------->
<!------------- Confirm delete -------------->
<div class="modal" id="confirmDeleteWantGift">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">

      <!-- Modal Header -->
      <div class="modal-header">
        <h4 class="modal-title">¿Segur@ que quieres borrar tu respuesta?</h4>
        <a type="button" class="button-close" data-bs-dismiss="modal">
            <i class="fa-solid fa-xmark"></i>
        </a>
      </div>

      <!-- Modal body -->
      <div class="modal-body">
        <form id="deleteWantGift" method="post">
            <input type="hidden" name="id_comm" id="deleteWantGift-idcomm">
            <button type="submit" class="button-primary" data-bs-dismiss="modal">Confirmar</button>
        </form>
      </div>

    </div>
  </div>
</div>


<!--------------------------------------->
<!------------- View contact -------------->
<div class="modal" id="viewContact">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">

      <div class="modal-header">
        <h4 class="modal-title">Contacto: <span id="viewContact-name"></span></h4>
        <a type="button" class="button-close" data-bs-dismiss="modal">
            <i class="fa-solid fa-xmark"></i>
        </a>
      </div>

      <div class="modal-body">
        <div>
            <div class="mb-3">
                <strong>Email: </strong><span id="viewContact-email"></span>
            </div>
            <div class="mb-3">
                <strong>Respuesta: </strong><span id="viewContact-wantgift"></span>
            </div>
            <div class="mb-3">
                <strong>Notas: </strong><span id="viewContact-note"></span>
            </div>
            <?php if ($exchange['drawn_on']) { ?>
            <div>
                <strong><i class="fa-solid fa-dice"></i> Resultado del contacto:</strong>
                <p id="viewContact-result"></p>
            </div>
            <?php } ?>
        </div>
      </div>

    </div>
  </div>
</div>

<!--------------------------------------->
<!------------- Add contact ------------>
<div class="modal" id="newContact">
  <div class="modal-dialog modal-dialog-centered modal-lg">
    <div class="modal-content">

      <!-- Modal Header -->
      <div class="modal-header">
        <h4 class="modal-title">Agregar contacto nuevo</h4>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>

      <!-- Modal body -->
      <div class="modal-body">
        <form method="post" id="newContactForm">
            <div class="mb-3 mt-3">
                <label for="name" class="form-label">Nombre del contacto*:</label>
                <input type="text" class="form-control" placeholder="Ejemplo: Mi tio roberto" name="name" required>
            </div>
            <div class="mb-3 mt-3">
                <label for="email" class="form-label">Email del contacto:</label>
                <input type="email" class="form-control" name="email" placeholder="Opcional, por si quieres que le llegue por correo sus resultados">
            </div>
            <div class="mb-3 mt-3">
                <label for="wantgift" class="form-label">Respuesta del contacto:</label>
                <textarea class="form-control" placeholder="Opcional, que quiere de regalo (Respuesta a la pregunta central)" name="wantgift"></textarea>
            </div>
            <div class="mb-3 mt-3">
                <label for="notes" class="form-label">Notas:</label>
                <textarea class="form-control" placeholder="Opcional, Ejemplo: Ojo no le gustan los dulces" name="note"></textarea>
            </div>
            <input type="hidden" name="id_exchange" value="<?php echo e($exchange['id']); ?>">
            <button type="submit" class="button-primary" data-bs-dismiss="modal">Crear</button>
        </form>
      </div>

    </div>
  </div>
</div>


<!--------------------------------------->
<!------------- Confirm delete -------------->
<div class="modal" id="deleteContact">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">

      <!-- Modal Header -->
      <div class="modal-header">
        <h4 class="modal-title">¿Segur@ que quieres borrar el contacto?</h4>
        <a type="button" class="button-close" data-bs-dismiss="modal">
            <i class="fa-solid fa-xmark"></i>
        </a>
      </div>

      <!-- Modal body -->
      <div class="modal-body">
        <form id="deleteContactForm" method="post">
            <label class="form-label" id="deleteContact-text"></label>
            <input type="hidden" name="id" id="deleteContact-id">
            <button type="submit" class="button-primary" data-bs-dismiss="modal">Confirmar</button>
        </form>
      </div>

    </div>
  </div>
</div>

<!--------------------------------------->
<!------------- make raffle -------------->
<div class="modal" id="makeRaffle">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">

      <!-- Modal Header -->
      <div class="modal-header">
        <h4 class="modal-title">¿Quiéres realizar el sorteo?</h4>
        <a type="button" class="button-close" data-bs-dismiss="modal">
            <i class="fa-solid fa-xmark"></i>
        </a>
      </div>

      <!-- Modal body -->
      <div class="modal-body">
        <div>
            <p>Antes de realizarlo revisa que todo esté correcto, todas las personas estén participando y hayan agregado sus respuestas. Una vez realizado el sorteo, no se puede volver a sortear.</p>
            <h6 id="raffle-loading">Realizando sorteo.. Espera... <div class="spinner-border"></div></h6>
            <button type="submit" class="button-primary" onclick="makeRaffle(<?php echo (int)$id; ?>)">Realizar sorteo <i class="fa-solid fa-dice"></i></button>
        </div>
      </div>

    </div>
  </div>
</div>

<!--------------------------------------->
<!------------- view raffle -------------->
<div class="modal" id="viewResultsRaffle">
  <div class="modal-dialog modal-dialog-centered modal-lg">
    <div class="modal-content">

      <!-- Modal Header -->
      <div class="modal-header">
        <h4 class="modal-title">Resultados del sorteo</h4>
        <a type="button" class="button-close" data-bs-dismiss="modal">
            <i class="fa-solid fa-xmark"></i>
        </a>
      </div>

      <!-- Modal body -->
      <div class="modal-body">
        <div id="viewResultsRaffle-content">    
        </div>
      </div>

    </div>
  </div>
</div>

<!--------------------------------------->
<!--------- send results email ---------->
<div class="modal" id="sendResultsByEmail">
  <div class="modal-dialog modal-dialog-centered modal-lg">
    <div class="modal-content">

      <!-- Modal Header -->
      <div class="modal-header">
        <h4 class="modal-title">¿Quiéres enviar los resultados del sorteo a los usuarios por email?</h4>
        <a type="button" class="button-close" data-bs-dismiss="modal">
            <i class="fa-solid fa-xmark"></i>
        </a>
      </div>

      <!-- Modal body -->
      <div class="modal-body">
        <div>
            <div class="mb-3 mt-3">
                <label class="form-label">Si confirmas, se enviará un email a cada participante (En caso de los contactos, se enviará solo si tienen un email disponible) con los resultados del sorteo (Solo se enviará sus resultados y no podrán ver el resto).</label>
            </div>
            <h6 id="sendEmail-loading">Enviando emails.. Espera... <div class="spinner-border"></div></h6>
            <button type="submit" class="button-primary" onclick="sendResultsByEmail(<?php echo (int)$id; ?>)">Enviar <i class="fa-solid fa-paper-plane"></i></button>
        </div>
      </div>

    </div>
  </div>
</div>

<!--------------------------------------->
<!------------- close entrance -------------->
<div class="modal" id="entranceLock">
  <div class="modal-dialog modal-dialog-centered modal-lg">
    <div class="modal-content">

      <!-- Modal Header -->
      <div class="modal-header">
        <h4 class="modal-title">¿Quiéres cerrar las entradas a este intercambio?</h4>
        <a type="button" class="button-close" data-bs-dismiss="modal">
            <i class="fa-solid fa-xmark"></i>
        </a>
      </div>

      <!-- Modal body -->
      <div class="modal-body">
        <p>Si cierras las entradas, otros usuarios ya no podrán unirse a este intercambio hasta que las vuelvas a abrir.</p>
        <button type="submit" class="button-primary" onclick="entranceLock(<?php echo (int)$id; ?>)">Bloquear entradas <i class="fa-solid fa-lock"></i></button>
      </div>

    </div>
  </div>
</div>

<!--------------------------------------->
<!------------- open entrance -------------->
<div class="modal" id="entranceUnlock">
  <div class="modal-dialog modal-dialog-centered modal-lg">
    <div class="modal-content">

      <!-- Modal Header -->
      <div class="modal-header">
        <h4 class="modal-title">¿Quiéres abrir las entradas a este intercambio?</h4>
        <a type="button" class="button-close" data-bs-dismiss="modal">
            <i class="fa-solid fa-xmark"></i>
        </a>
      </div>

      <!-- Modal body -->
      <div class="modal-body">
        <p>Si abres las entradas, otros usuarios ya podrán unirse al intercambio. Puedes volver a cerrar las entradas después.</p>
        <button type="submit" class="button-primary" onclick="entranceUnlock(<?php echo (int)$id; ?>)">Desbloquear entradas <i class="fa-solid fa-lock-open"></i></button>
      </div>

    </div>
  </div>
</div>
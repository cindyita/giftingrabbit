<div class="main">

    <div class="white-box app-download">
        <div class="app-hero d-flex flex-column flex-lg-row align-items-center gap-4">
            <div class="app-hero-text">
                <span class="app-badge"><i class="fa-brands fa-android"></i> App para Android</span>
                <h1>Gifting Rabbit en tu celular</h1>
                <p>Organiza tus intercambios, descubre a quién le vas a regalar y juega con tus amigos en tus fiestas, todo desde la app.</p>

                <?php if ($apk) { ?>
                    <a href="<?php echo e($apk['url']); ?>" download="GiftingRabbit.apk" class="app-download-link">
                        <button class="button-display"><span><i class="fa-solid fa-download"></i> Descargar APK</span></button>
                    </a>
                    <p class="app-file-info app-muted">
                        <?php echo e($apk['size']); ?> MB · Actualizada el <?php echo e($apk['date']); ?>
                    </p>
                <?php } else { ?>
                    <button class="button-display" disabled><span><i class="fa-solid fa-clock"></i> Muy pronto</span></button>
                    <p class="app-file-info app-muted">Estamos preparando la descarga. Mientras tanto, puedes usar Gifting Rabbit desde aquí, en la web.</p>
                <?php } ?>

                <p class="app-file-info app-muted">
                    <i class="fa-brands fa-apple"></i> ¿Tienes iPhone? Por ahora usa la versión web desde Safari; funciona igual.
                </p>
            </div>
            <div class="app-hero-imgs">
                <img src="./assets/img/system/app-preview.webp" alt="Pantalla de la app con el resultado del sorteo" loading="lazy">
                <img src="./assets/img/system/app-preview-games.webp" alt="Pantalla del juego del elefante blanco" loading="lazy" class="second">
            </div>
        </div>
    </div>

    <br>

    <div class="white-box">
        <h2 class="text-center mb-4">¿Qué incluye la app?</h2>
        <div class="row text-center app-features">
            <div class="col-md-4">
                <span class="fa-stack fa-3x">
                    <i class="fas fa-circle fa-stack-2x text-secondary"></i>
                    <i class="fas fa-gift fa-stack-1x fa-inverse text-primary"></i>
                </span>
                <h4 class="my-3">Tus intercambios</h4>
                <p>Crea intercambios, únete con un código, responde la pregunta central, comenta y haz el sorteo. Es tu misma cuenta de la web.</p>
            </div>
            <div class="col-md-4">
                <span class="fa-stack fa-3x">
                    <i class="fas fa-circle fa-stack-2x text-secondary"></i>
                    <i class="fas fa-dice fa-stack-1x fa-inverse text-primary"></i>
                </span>
                <h4 class="my-3">Juegos para fiestas</h4>
                <p>Sorteo rápido, elefante blanco, papa caliente y yo nunca nunca. Funcionan sin internet.</p>
            </div>
            <div class="col-md-4">
                <span class="fa-stack fa-3x">
                    <i class="fas fa-circle fa-stack-2x text-secondary"></i>
                    <i class="fas fa-share-nodes fa-stack-1x fa-inverse text-primary"></i>
                </span>
                <h4 class="my-3">Comparte fácil</h4>
                <p>Manda el código de tu intercambio o los resultados de los juegos por WhatsApp en un toque.</p>
            </div>
        </div>
    </div>

    <br>

    <div class="white-box">
        <h2 class="mb-3">¿Cómo instalarla?</h2>
        <ol class="app-steps">
            <li>
                <strong>Descarga el archivo</strong> con el botón de arriba desde tu celular Android.
            </li>
            <li>
                <strong>Ábrelo</strong> desde las notificaciones o desde la carpeta <em>Descargas</em>.
            </li>
            <li>
                Si aparece el aviso <em>"Por seguridad, tu teléfono no puede instalar apps de esta fuente"</em>, toca <strong>Configuración</strong> y activa <strong>Permitir de esta fuente</strong> para tu navegador. Luego regresa.
            </li>
            <li>
                Toca <strong>Instalar</strong>. Si Google Play Protect te pregunta, elige <strong>Instalar de todos modos</strong>.
            </li>
            <li>
                Abre Gifting Rabbit e <strong>inicia sesión con tu misma cuenta</strong> de la web.
            </li>
        </ol>
        <p class="app-muted mb-0">
            <i class="fa-solid fa-rotate"></i> Para actualizar, descarga e instala la versión nueva encima; no pierdes tus datos.
        </p>

        <?php if ($apk) { ?>
            <details class="app-checksum mt-3">
                <summary class="app-muted">Verificar el archivo (SHA-256)</summary>
                <code><?php echo e($apk['sha256']); ?></code>
            </details>
        <?php } ?>
    </div>

</div>

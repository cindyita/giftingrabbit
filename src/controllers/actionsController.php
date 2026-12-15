<?php

require_once __DIR__ . "/../models/queryModel.php";
require_once __DIR__ . "/../../config.php";
require_once __DIR__ . "/../resources/security.php";
require_once __DIR__ . "/actions.php";
startSecureSession();

$action = $_GET['action'] ?? '';
switch ($action) {
    case 'login':
        login();
    break;
    case 'checkusername':
        checkusername();
    break;
    case 'checkemail':
        checkemail();
    break;
    case 'signup':
        signup();
    break;
    case 'forgotPassword':
        forgotPassword();
    break;
    case 'recoverPass':
        recoverPass();
    break;
    /*--------------------*/
    case 'saveprofile':
        saveprofile();
    break;
    case 'updateProfile':
        updateProfile();
    break;
    case 'sendContactForm':
        sendContactForm();
    break;
    /*--------------------*/
    case 'saveSettings':
        saveSettings();
    break;
    case 'deleteAccount':
        deleteAccount();
    break;
    /*--------------------*/
    case 'createExchange':
        createExchange();
    break;
    case 'updateFeedExchanges':
        updateFeedExchanges();
    break;
    case 'joinExchange':
        joinExchange();
    break;
    case 'exitExchange':
        exitExchange();
    break;
    case 'deleteExchange':
        deleteExchange();
    break;
    /*---------------------*/
    case 'kickUserExchange':
        kickUserExchange();
    break;
    case 'newCommentPost':
        newCommentPost();
    break;
    case 'updateCommentPost':
        updateCommentPost();
    break;
    case 'deleteCommentPost':
        deleteCommentPost();
    break;
    case 'giveAdmin';
        giveAdmin();
    break;
    case 'editExchange':
        editExchange();
    break;
    case 'newWantGift':
        newWantGift();
    break;
    case 'deleteWantGift':
        deleteWantGift();
    break;
    case 'updateWantGift':
        updateWantGift();
    break;
    case 'newContact':
        newContact();
    break;
    case 'resultContact':
        resultContact();
    break;
    case 'makeRaffle':
        makeRaffle();
    break;
    case 'viewResultsRaffle':
        viewResultsRaffle();
    break;
    case 'sendResultsByEmail':
        sendResultsByEmail();
    break;
    case 'entranceLock':
        entranceLock();
    break;
    case 'entranceUnlock':
        entranceUnlock();
    break;
    /*---------------------*/
    default:
        echo json_encode("No action defined: ".$action, JSON_HEX_TAG | JSON_HEX_AMP);
    break;
}

<?php
/*
Plugin Name: SongDis mail
Description: Sends WordPress email through ZeptoMail.
*/

add_action('phpmailer_init', function ($mail) {
    $password = getenv('BLOG_SMTP_PASSWORD');
    if (! $password) {
        return;
    }
    $mail->isSMTP();
    $mail->Host = 'smtp.zeptomail.com';
    $mail->Port = 587;
    $mail->SMTPSecure = 'tls';
    $mail->SMTPAuth = true;
    $mail->Username = 'emailapikey';
    $mail->Password = $password;
});

add_filter('wp_mail_from', fn () => getenv('BLOG_MAIL_FROM') ?: 'noreply@songdis.com');
add_filter('wp_mail_from_name', fn () => 'SongDis Blog');

add_action('wp_mail_failed', function ($error) {
    error_log('SongDis blog mail failed: ' . $error->get_error_message());
});

export function createPasswordResetEmailService({ transport, from, frontendOrigin }) {
  async function sendResetEmail(email, token) {
    const resetUrl = new URL('/reset-password', frontendOrigin);
    resetUrl.searchParams.set('token', token);

    await transport.sendMail({
      from,
      to: email,
      subject: 'Reset your HomeFix password',
      text: [
        'We received a request to reset your HomeFix password.',
        '',
        `Open this link to choose a new password: ${resetUrl.href}`,
        '',
        'If you did not request a password reset, you can ignore this email.',
      ].join('\n'),
    });
  }

  return { sendResetEmail };
}
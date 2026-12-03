export interface RegistrationEmailProps {
  participantName: string;
  eventName: string;
  registrationId: string;
  checkInCode: string;
  eventDate: string;
  venue: string;
  lookupUrl: string;
}

export interface CertificateEmailProps {
  recipientName: string;
  eventName: string;
  category: string;
  certificateNumber: string;
  verifyUrl: string;
  downloadUrl: string;
}

export interface AttendanceEmailProps {
  participantName: string;
  eventName: string;
  attendedAt: string;
  certificateNotice?: string;
}

export function renderRegistrationEmail(props: RegistrationEmailProps): { subject: string; html: string; text: string } {
  const subject = `Confirmed: Registration for ${props.eventName} (${props.registrationId})`;
  
  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #030208; color: #f7f4fb; margin: 0; padding: 24px; }
    .card { max-width: 600px; margin: 0 auto; background: #0a0812; border: 1px solid rgba(197, 165, 255, 0.2); border-radius: 16px; padding: 32px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
    .header { border-bottom: 1px solid rgba(197, 165, 255, 0.15); padding-bottom: 20px; margin-bottom: 24px; }
    .brand { font-size: 13px; font-weight: 700; letter-spacing: 0.1em; color: #c5a5ff; text-transform: uppercase; }
    .title { font-size: 24px; font-weight: 800; color: #ffffff; margin-top: 8px; margin-bottom: 0; }
    .content { line-height: 1.6; color: rgba(247, 244, 251, 0.85); font-size: 15px; }
    .badge { display: inline-block; background: rgba(139, 92, 246, 0.15); border: 1px solid #8b5cf6; color: #c5a5ff; font-family: monospace; font-size: 18px; font-weight: bold; padding: 8px 16px; border-radius: 8px; margin: 16px 0; }
    .details-box { background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 10px; padding: 18px; margin: 20px 0; }
    .details-row { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px; }
    .details-label { color: rgba(247, 244, 251, 0.5); }
    .details-val { color: #ffffff; font-weight: 600; text-align: right; }
    .btn { display: inline-block; background: #c5a5ff; color: #0c0712; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 999px; margin-top: 20px; }
    .footer { margin-top: 32px; padding-top: 20px; border-top: 1px solid rgba(255, 255, 255, 0.1); font-size: 12px; color: rgba(247, 244, 251, 0.45); text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="brand">Developer Student Community · SVCE</div>
      <h1 class="title">Registration Confirmed</h1>
    </div>
    <div class="content">
      <p>Hello <strong>${props.participantName}</strong>,</p>
      <p>Your registration for <strong>${props.eventName}</strong> has been successfully received and recorded in the official event ledger.</p>
      
      <div>Your Unique Registration ID:</div>
      <div class="badge">${props.registrationId}</div>

      <div class="details-box">
        <div class="details-row">
          <span class="details-label">Event</span>
          <span class="details-val">${props.eventName}</span>
        </div>
        <div class="details-row">
          <span class="details-label">Date & Time</span>
          <span class="details-val">${props.eventDate}</span>
        </div>
        <div class="details-row">
          <span class="details-label">Venue</span>
          <span class="details-val">${props.venue}</span>
        </div>
        <div class="details-row">
          <span class="details-label">Check-in Code</span>
          <span class="details-val" style="font-family: monospace;">${props.checkInCode}</span>
        </div>
      </div>

      <p>Please keep this Registration ID handy during on-site badge pickup and QR attendance verification.</p>

      <a href="${props.lookupUrl}" class="btn">View Registration Portal</a>
    </div>
    <div class="footer">
      Developer Student Community, Sri Venkateswara College of Engineering.<br>
      This is an automated notification. ₹0 operational cost platform.
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
Registration Confirmed for ${props.eventName}
Developer Student Community · SVCE

Hello ${props.participantName},

Your registration has been confirmed.
Registration ID: ${props.registrationId}
Event: ${props.eventName}
Date: ${props.eventDate}
Venue: ${props.venue}
Check-in Code: ${props.checkInCode}

Access your registration details online: ${props.lookupUrl}
  `.trim();

  return { subject, html, text };
}

export function renderCertificateEmail(props: CertificateEmailProps): { subject: string; html: string; text: string } {
  const subject = `Your Official Certificate for ${props.eventName} is Ready`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #030208; color: #f7f4fb; margin: 0; padding: 24px; }
    .card { max-width: 600px; margin: 0 auto; background: #0a0812; border: 1px solid rgba(197, 165, 255, 0.2); border-radius: 16px; padding: 32px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
    .header { border-bottom: 1px solid rgba(197, 165, 255, 0.15); padding-bottom: 20px; margin-bottom: 24px; }
    .brand { font-size: 13px; font-weight: 700; letter-spacing: 0.1em; color: #c5a5ff; text-transform: uppercase; }
    .title { font-size: 24px; font-weight: 800; color: #ffffff; margin-top: 8px; margin-bottom: 0; }
    .content { line-height: 1.6; color: rgba(247, 244, 251, 0.85); font-size: 15px; }
    .cert-box { background: rgba(139, 92, 246, 0.08); border: 1px solid rgba(197, 165, 255, 0.3); border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0; }
    .cert-num { font-family: monospace; font-size: 18px; font-weight: 700; color: #c5a5ff; margin: 8px 0; }
    .btn { display: inline-block; background: #c5a5ff; color: #0c0712; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 999px; margin-top: 10px; }
    .footer { margin-top: 32px; padding-top: 20px; border-top: 1px solid rgba(255, 255, 255, 0.1); font-size: 12px; color: rgba(247, 244, 251, 0.45); text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="brand">Developer Student Community · SVCE</div>
      <h1 class="title">Certificate Issued</h1>
    </div>
    <div class="content">
      <p>Dear <strong>${props.recipientName}</strong>,</p>
      <p>Congratulations! Your official <strong>Certificate of ${props.category}</strong> for participating in <strong>${props.eventName}</strong> has been generated and cryptographically registered.</p>
      
      <div class="cert-box">
        <div style="font-size: 13px; color: rgba(247, 244, 251, 0.6); text-transform: uppercase; letter-spacing: 0.08em;">Official Certificate ID</div>
        <div class="cert-num">${props.certificateNumber}</div>
        <p style="font-size: 13px; color: rgba(247, 244, 251, 0.7); margin-top: 6px;">Verified on the public DSC Registry with embedded tamper-proof QR verification.</p>
        <a href="${props.verifyUrl}" class="btn">View & Download Certificate PDF</a>
      </div>

      <p>This certificate can be permanently verified at any time by scanning its QR code or visiting our public verification portal.</p>
    </div>
    <div class="footer">
      Developer Student Community, Sri Venkateswara College of Engineering.<br>
      Automated credential issuance pipeline.
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
Official Certificate Issued for ${props.eventName}
Developer Student Community · SVCE

Hello ${props.recipientName},

Your Certificate of ${props.category} for ${props.eventName} is now available!
Certificate Number: ${props.certificateNumber}

Verify and download your certificate:
${props.verifyUrl}
  `.trim();

  return { subject, html, text };
}

import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import QRCode from "qrcode";

export interface CertificateData {
  certificateNumber: string;
  recipientName: string;
  eventName: string;
  category: string;
  issueDate: string;
  verificationUrl: string;
}

/**
 * Generates an authentic, high-resolution PDF certificate with embedded QR code.
 * Follows DSC SVCE dark luxury aesthetic styling with gold/violet accents.
 */
export async function generateCertificatePdf(data: CertificateData): Promise<Uint8Array> {
  // Landscape A4: 842 x 595 points
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([842, 595]);
  const { width, height } = page.getSize();

  // Load standard fonts
  const fontHelveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontHelvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontCourierBold = await pdfDoc.embedFont(StandardFonts.CourierBold);

  // Colors
  const bgDark = rgb(0.04, 0.03, 0.06); // #0a0810
  const bgCard = rgb(0.06, 0.04, 0.09); // #100b18
  const accentViolet = rgb(0.55, 0.36, 0.96); // #8b5cf6
  const accentLilac = rgb(0.77, 0.65, 1.0); // #c5a5ff
  const textWhite = rgb(0.98, 0.97, 1.0); // #faf7ff
  const textMuted = rgb(0.75, 0.72, 0.82); // rgba
  const borderCol = rgb(0.25, 0.18, 0.38);

  // 1. Draw Background
  page.drawRectangle({
    x: 0,
    y: 0,
    width,
    height,
    color: bgDark,
  });

  // Inner card background
  page.drawRectangle({
    x: 20,
    y: 20,
    width: width - 40,
    height: height - 40,
    color: bgCard,
    borderColor: borderCol,
    borderWidth: 1.5,
  });

  // Outer and inner decorative border lines
  page.drawRectangle({
    x: 28,
    y: 28,
    width: width - 56,
    height: height - 56,
    borderColor: accentViolet,
    borderWidth: 0.75,
  });

  // Corner accent marks
  const cornerSize = 16;
  const corners = [
    { x: 28, y: 28 },
    { x: width - 28 - cornerSize, y: 28 },
    { x: 28, y: height - 28 - cornerSize },
    { x: width - 28 - cornerSize, y: height - 28 - cornerSize },
  ];
  for (const c of corners) {
    page.drawRectangle({
      x: c.x,
      y: c.y,
      width: cornerSize,
      height: cornerSize,
      color: accentViolet,
    });
  }

  // 2. Organization Header
  const orgTitle = "DEVELOPER STUDENT COMMUNITY · SVCE";
  const orgSub = "SRI VENKATESWARA COLLEGE OF ENGINEERING (AUTONOMOUS)";
  
  const orgWidth = fontHelveticaBold.widthOfTextAtSize(orgTitle, 13);
  page.drawText(orgTitle, {
    x: (width - orgWidth) / 2,
    y: height - 70,
    size: 13,
    font: fontHelveticaBold,
    color: accentLilac,
  });

  const subWidth = fontHelvetica.widthOfTextAtSize(orgSub, 9);
  page.drawText(orgSub, {
    x: (width - subWidth) / 2,
    y: height - 86,
    size: 9,
    font: fontHelvetica,
    color: textMuted,
  });

  // 3. Certificate Title
  const certTitle = `CERTIFICATE OF ${data.category.toUpperCase()}`;
  const certTitleWidth = fontHelveticaBold.widthOfTextAtSize(certTitle, 24);
  page.drawText(certTitle, {
    x: (width - certTitleWidth) / 2,
    y: height - 135,
    size: 24,
    font: fontHelveticaBold,
    color: textWhite,
  });

  // Decorative divider line under title
  page.drawLine({
    start: { x: (width - 160) / 2, y: height - 148 },
    end: { x: (width + 160) / 2, y: height - 148 },
    thickness: 1.5,
    color: accentViolet,
  });

  // 4. "This is proudly presented to"
  const presentText = "THIS IS PROUDLY CONFERRED UPON";
  const presentWidth = fontHelvetica.widthOfTextAtSize(presentText, 10);
  page.drawText(presentText, {
    x: (width - presentWidth) / 2,
    y: height - 185,
    size: 10,
    font: fontHelvetica,
    color: textMuted,
  });

  // 5. Recipient Name
  const recipient = data.recipientName.toUpperCase();
  const recipientWidth = fontHelveticaBold.widthOfTextAtSize(recipient, 28);
  page.drawText(recipient, {
    x: (width - recipientWidth) / 2,
    y: height - 230,
    size: 28,
    font: fontHelveticaBold,
    color: accentLilac,
  });

  // Underline for recipient name
  page.drawLine({
    start: { x: 180, y: height - 242 },
    end: { x: width - 180, y: height - 242 },
    thickness: 0.75,
    color: borderCol,
  });

  // 6. Statement text
  const statement1 = `in recognition of active participation, innovation, and technical excellence at`;
  const st1Width = fontHelvetica.widthOfTextAtSize(statement1, 12);
  page.drawText(statement1, {
    x: (width - st1Width) / 2,
    y: height - 275,
    size: 12,
    font: fontHelvetica,
    color: textWhite,
  });

  const eventTitle = data.eventName;
  const eventWidth = fontHelveticaBold.widthOfTextAtSize(eventTitle, 16);
  page.drawText(eventTitle, {
    x: (width - eventWidth) / 2,
    y: height - 302,
    size: 16,
    font: fontHelveticaBold,
    color: accentLilac,
  });

  const statement2 = `organized by the Developer Student Community at SVCE on ${data.issueDate}.`;
  const st2Width = fontHelvetica.widthOfTextAtSize(statement2, 11);
  page.drawText(statement2, {
    x: (width - st2Width) / 2,
    y: height - 325,
    size: 11,
    font: fontHelvetica,
    color: textMuted,
  });

  // 7. QR Code Generation and Embedding
  const qrBuffer = await QRCode.toBuffer(data.verificationUrl, {
    width: 200,
    margin: 1,
    color: {
      dark: "#000000",
      light: "#ffffff",
    },
  });

  const qrImage = await pdfDoc.embedPng(qrBuffer);
  const qrSize = 75;
  const qrX = 65;
  const qrY = 70;

  // Background for QR code
  page.drawRectangle({
    x: qrX - 4,
    y: qrY - 4,
    width: qrSize + 8,
    height: qrSize + 8,
    color: rgb(1, 1, 1),
    borderColor: accentViolet,
    borderWidth: 1,
  });

  page.drawImage(qrImage, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });

  // Text under QR
  page.drawText("SCAN TO VERIFY", {
    x: qrX - 1,
    y: qrY - 14,
    size: 7,
    font: fontHelveticaBold,
    color: accentLilac,
  });

  // 8. Signatures Block
  const sigY = 95;
  const sigLineWidth = 150;

  // Faculty Advisor Signature Line
  page.drawLine({
    start: { x: width - 400, y: sigY },
    end: { x: width - 400 + sigLineWidth, y: sigY },
    thickness: 1,
    color: borderCol,
  });
  page.drawText("Dr. C. Jayakumar", {
    x: width - 400 + 25,
    y: sigY + 8,
    size: 11,
    font: fontHelveticaBold,
    color: textWhite,
  });
  page.drawText("Faculty Advisor · DSC SVCE", {
    x: width - 400 + 10,
    y: sigY - 14,
    size: 8,
    font: fontHelvetica,
    color: textMuted,
  });

  // Community Lead Signature Line
  page.drawLine({
    start: { x: width - 215, y: sigY },
    end: { x: width - 215 + sigLineWidth, y: sigY },
    thickness: 1,
    color: borderCol,
  });
  page.drawText("Lead Organizer", {
    x: width - 215 + 32,
    y: sigY + 8,
    size: 11,
    font: fontHelveticaBold,
    color: textWhite,
  });
  page.drawText("President · DSC SVCE", {
    x: width - 215 + 24,
    y: sigY - 14,
    size: 8,
    font: fontHelvetica,
    color: textMuted,
  });

  // 9. Certificate ID Footer
  const certIdText = `CERTIFICATE ID: ${data.certificateNumber}`;
  page.drawText(certIdText, {
    x: 65,
    y: 42,
    size: 8,
    font: fontCourierBold,
    color: textMuted,
  });

  const secNote = "TAMPER-PROOF RECORD REGISTERED ON DSC CENTRAL REPOSITORY";
  const secNoteWidth = fontHelvetica.widthOfTextAtSize(secNote, 6.5);
  page.drawText(secNote, {
    x: width - secNoteWidth - 65,
    y: 42,
    size: 6.5,
    font: fontHelvetica,
    color: accentViolet,
  });

  return pdfDoc.save();
}

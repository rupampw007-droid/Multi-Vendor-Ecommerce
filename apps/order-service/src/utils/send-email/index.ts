import dotenv from 'dotenv';
import ejs from 'ejs';
import nodemailer from 'nodemailer';
import path from 'path';

dotenv.config();

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  service: process.env.SMTP_SERVICE,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

const renderEmailTemplate = async (
  templateName: string,
  data: Record<string, unknown>,
): Promise<string> => {
  const templatePath = path.join(
    process.cwd(),
    'apps',
    'order-service',
    'src',
    'utils',
    'send-email',
    'email-templates',
    `${templateName}.ejs`,
  );

  return ejs.renderFile(templatePath, data);
};

export const sendEmail = async (
  to: string,
  subject: string,
  templateName: string,
  data: Record<string, unknown>,
): Promise<boolean> => {
  try {
    if (!to?.trim()) {
      throw new Error('Recipient email is required');
    }

    const html = await renderEmailTemplate(templateName, data);

    await transporter.sendMail({
      from: `<${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    });

    return true;
  } catch {
    return false;
  }
};
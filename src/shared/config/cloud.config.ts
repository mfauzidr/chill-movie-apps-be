import { v2 as cloudinary, ConfigOptions } from "cloudinary";

const cloudName = process.env.CLOUD_NAME?.trim();
const cloudKey = process.env.CLOUD_KEY?.trim();
const cloudSecret = process.env.CLOUD_SECRET?.trim();

const invalidSettings: string[] = [];
if (!cloudName || /\s/u.test(cloudName)) invalidSettings.push("CLOUD_NAME");
if (!cloudKey || /\s/u.test(cloudKey)) invalidSettings.push("CLOUD_KEY");
if (!cloudSecret || /\s/u.test(cloudSecret))
  invalidSettings.push("CLOUD_SECRET");

if (invalidSettings.length > 0) {
  throw new Error(`Invalid Cloudinary settings: ${invalidSettings.join(", ")}`);
}

const cloudConfig: ConfigOptions = {
  cloud_name: cloudName!,
  api_key: cloudKey!,
  api_secret: cloudSecret!,
  secure: true,
};

cloudinary.config(cloudConfig);

export default cloudinary;

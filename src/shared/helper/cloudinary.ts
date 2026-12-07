import { UploadApiOptions, UploadApiResponse } from "cloudinary";
import cloudinary from "../config/cloud.config";

export const cloudinaryUploader = async (
  file: { buffer: Buffer },
  folder: string,
): Promise<string> => {
  const uploadConfig: UploadApiOptions = {
    folder: `chill-movie-apps/${folder}`,
  };

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      uploadConfig,
      (error, response) => {
        if (error) {
          reject(error);
        } else if (response) {
          resolve(response);
        } else {
          reject(new Error("Cloudinary upload failed"));
        }
      },
    );

    uploadStream.end(file.buffer);
  });

  if (!result.secure_url) {
    throw new Error("Cloudinary upload returned no secure URL");
  }

  return result.secure_url;
};


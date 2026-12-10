import { Request, Response } from "express";
import { AppError } from "../../shared/helper/appError";
import {
  IContentParams,
  IContentCreateBody,
  IContentUpdateBody,
} from "./contents.model";
import * as contentsService from "./contents.service";
import { IContentResponse } from "../../shared/models/response.model";

export const getAllContents = async (
  req: Request,
  res: Response<IContentResponse>,
) => {
  const contents = await contentsService.findAll(req.query);

  res.status(200).json({
    success: true,
    message: "Contents Retrieved Successfully.",
    meta: {
      total_count: contents.total_count,
      filtered_count: contents.filtered_count,
      current_page: contents.current_page,
      per_page: contents.per_page,
      total_pages: contents.total_pages,
    },
    results: contents.records,
  });
};

export const getContentByUuid = async (
  req: Request<IContentParams>,
  res: Response<IContentResponse>,
) => {
  const { uuid } = req.params;
  if (!uuid) {
    throw new AppError("NO_ID", "UUID must be provided", 400);
  }

  const contents = await contentsService.findByUuid(uuid);
  if (contents.length === 0) {
    throw new AppError("NOT_FOUND", "Content Not Found", 404);
  }

  res.status(200).json({
    success: true,
    message: "Content Retrieved Successfully.",
    results: contents,
  });
};

export const createContent = async (
  req: Request<{}, {}, IContentCreateBody>,
  res: Response<IContentResponse>,
) => {
  const files = !Array.isArray(req.files) ? req.files : undefined;
  const content = await contentsService.insert(req.body, files);
  res.status(201).json({
    success: true,
    message: "Content Created Successfully.",
    results: content,
  });
};

export const updateContent = async (
  req: Request<{ uuid: string }, {}, IContentUpdateBody>,
  res: Response<IContentResponse>,
) => {
  const { uuid } = req.params;
  if (!uuid) {
    throw new AppError("NO_ID", "UUID must be provided", 400);
  }

  const files = !Array.isArray(req.files) ? req.files : undefined;
  const content = await contentsService.update(uuid, req.body, files);
  if (content.length === 0) {
    throw new AppError("NOT_FOUND", "Content Not Found", 404);
  }

  res.status(200).json({
    success: true,
    message: "Content Updated Successfully.",
    results: content,
  });
};

export const deactivateContent = async (
  req: Request<{ uuid: string }>,
  res: Response<IContentResponse>,
) => {
  const { uuid } = req.params;
  if (!uuid) {
    throw new AppError("NO_ID", "UUID must be provided", 400);
  }

  const content = await contentsService.setActive(uuid, false);
  if (content.length === 0) {
    throw new AppError("NOT_FOUND", "Content Not Found", 404);
  }

  res.status(200).json({
    success: true,
    message: "Content Deactivated Successfully.",
    results: content,
  });
};

export const restoreContent = async (
  req: Request<{ uuid: string }>,
  res: Response<IContentResponse>,
) => {
  const { uuid } = req.params;
  if (!uuid) {
    throw new AppError("NO_ID", "UUID must be provided", 400);
  }

  const content = await contentsService.setActive(uuid, true);
  if (content.length === 0) {
    throw new AppError("NOT_FOUND", "Content Not Found", 404);
  }

  res.status(200).json({
    success: true,
    message: "Content Restored Successfully.",
    results: content,
  });
};

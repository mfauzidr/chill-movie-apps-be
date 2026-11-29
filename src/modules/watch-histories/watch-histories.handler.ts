import { Request, Response } from "express";
import { AppError } from "../../shared/helper/appError";
import { IWatchHistoryResponse } from "../../shared/models/response.model";
import {
  IWatchHistoryBody,
  IWatchHistoryParams,
  IWatchHistoryUserParams,
} from "./watch-histories.model";
import * as watchHistoriesService from "./watch-histories.service";

export const getWatchHistories = async (
  req: Request<IWatchHistoryUserParams>,
  res: Response<IWatchHistoryResponse>,
) => {
  const records = await watchHistoriesService.findByUserUuid(
    req.params.user_uuid,
  );
  res.status(200).json({
    success: true,
    message: "Watch Histories Retrieved Successfully.",
    results: records,
  });
};

export const getWatchHistory = async (
  req: Request<IWatchHistoryParams>,
  res: Response<IWatchHistoryResponse>,
) => {
  const records = await watchHistoriesService.findByUserAndContent(
    req.params.user_uuid,
    req.params.content_uuid,
  );
  if (records.length === 0) {
    throw new AppError("NOT_FOUND", "Watch History Not Found", 404);
  }
  res.status(200).json({
    success: true,
    message: "Watch History Retrieved Successfully.",
    results: records,
  });
};

export const putWatchHistory = async (
  req: Request<IWatchHistoryParams, {}, IWatchHistoryBody>,
  res: Response<IWatchHistoryResponse>,
) => {
  const record = await watchHistoriesService.upsert(
    req.params.user_uuid,
    req.params.content_uuid,
    req.body,
  );
  res.status(200).json({
    success: true,
    message: "Watch History Saved Successfully.",
    results: record,
  });
};

export const deleteWatchHistory = async (
  req: Request<IWatchHistoryParams>,
  res: Response<IWatchHistoryResponse>,
) => {
  await watchHistoriesService.deleteByUserAndContent(
    req.params.user_uuid,
    req.params.content_uuid,
  );
  res.status(200).json({
    success: true,
    message: "Watch History Deleted Successfully.",
  });
};

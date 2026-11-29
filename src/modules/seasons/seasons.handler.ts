import { Request, Response } from "express";
import { AppError } from "../../shared/helper/appError";
import { ISeasonResponse } from "../../shared/models/response.model";
import * as service from "./seasons.service";
const notFound = () => {
  throw new AppError("NOT_FOUND", "Season Not Found", 404);
};

export const getSeasonsByContent = async (
  req: Request<{ content_uuid: string }>,
  res: Response<ISeasonResponse>,
) => {
  const results = await service.findAllByContent(req.params.content_uuid);
  res
    .status(200)
    .json({
      success: true,
      message: "Seasons Retrieved Successfully.",
      results,
    });
};
export const getSeasonById = async (
  req: Request<{ id: string }>,
  res: Response<ISeasonResponse>,
) => {
  const results = await service.findById(req.params.id);
  if (!results.length) notFound();
  res
    .status(200)
    .json({
      success: true,
      message: "Season Retrieved Successfully.",
      results,
    });
};
export const createSeason = async (
  req: Request<{ content_uuid: string }>,
  res: Response<ISeasonResponse>,
) => {
  const results = await service.insert(req.params.content_uuid, req.body);
  res
    .status(201)
    .json({ success: true, message: "Season Created Successfully.", results });
};
export const updateSeason = async (
  req: Request<{ id: string }>,
  res: Response<ISeasonResponse>,
) => {
  const results = await service.update(req.params.id, req.body);
  if (!results.length) notFound();
  res
    .status(200)
    .json({ success: true, message: "Season Updated Successfully.", results });
};
export const deleteSeason = async (
  req: Request<{ id: string }>,
  res: Response,
) => {
  if (!(await service.deleteById(req.params.id))) notFound();
  res
    .status(200)
    .json({ success: true, message: "Season Deleted Successfully." });
};

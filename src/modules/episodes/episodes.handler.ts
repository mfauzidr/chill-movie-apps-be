import { Request, Response } from "express";
import { AppError } from "../../shared/helper/appError";
import { IEpisodeResponse } from "../../shared/models/response.model";
import * as service from "./episodes.service";
const notFound = () => {
  throw new AppError("NOT_FOUND", "Episode Not Found", 404);
};

export const getEpisodesBySeason = async (
  req: Request<{ season_id: string }>,
  res: Response<IEpisodeResponse>,
) => {
  const results = await service.findAllBySeason(req.params.season_id);
  res
    .status(200)
    .json({
      success: true,
      message: "Episodes Retrieved Successfully.",
      results,
    });
};
export const getEpisodeById = async (
  req: Request<{ id: string }>,
  res: Response<IEpisodeResponse>,
) => {
  const results = await service.findById(req.params.id);
  if (!results.length) notFound();
  res
    .status(200)
    .json({
      success: true,
      message: "Episode Retrieved Successfully.",
      results,
    });
};
export const createEpisode = async (
  req: Request<{ season_id: string }>,
  res: Response<IEpisodeResponse>,
) => {
  const results = await service.insert(req.params.season_id, req.body);
  res
    .status(201)
    .json({ success: true, message: "Episode Created Successfully.", results });
};
export const updateEpisode = async (
  req: Request<{ id: string }>,
  res: Response<IEpisodeResponse>,
) => {
  const results = await service.update(req.params.id, req.body);
  if (!results.length) notFound();
  res
    .status(200)
    .json({ success: true, message: "Episode Updated Successfully.", results });
};
export const deleteEpisode = async (
  req: Request<{ id: string }>,
  res: Response,
) => {
  if (!(await service.deleteById(req.params.id))) notFound();
  res
    .status(200)
    .json({ success: true, message: "Episode Deleted Successfully." });
};

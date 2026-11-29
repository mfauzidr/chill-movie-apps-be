import { Request, Response } from "express";
import { AppError } from "../../shared/helper/appError";
import { IMovieResponse } from "../../shared/models/response.model";
import * as service from "./movies.service";

export const getAllMovies = async (
  _req: Request,
  res: Response<IMovieResponse>,
) => {
  const results = await service.findAll();
  if (!results.length) throw new AppError("NOT_DATA", "No Data Found", 404);
  res
    .status(200)
    .json({
      success: true,
      message: "Movies Retrieved Successfully.",
      results,
    });
};

export const getMovieByContentUuid = async (
  req: Request<{ content_uuid: string }>,
  res: Response<IMovieResponse>,
) => {
  const results = await service.findByContentUuid(req.params.content_uuid);
  if (!results.length) throw new AppError("NOT_FOUND", "Movie Not Found", 404);
  res
    .status(200)
    .json({ success: true, message: "Movie Retrieved Successfully.", results });
};

export const updateMovie = async (
  req: Request<{ content_uuid: string }>,
  res: Response<IMovieResponse>,
) => {
  const results = await service.update(req.params.content_uuid, req.body);
  if (!results.length) throw new AppError("NOT_FOUND", "Movie Not Found", 404);
  res
    .status(200)
    .json({ success: true, message: "Movie Updated Successfully.", results });
};

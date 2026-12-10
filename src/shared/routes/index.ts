import { Router } from "express";
import { globalErrorHandler } from "../../middlewares/error.middleware";
import { requestLogger } from "../../middlewares/requestLogger.middleware";
import authRouter from "../../modules/auth/auth.router";
import usersRouter from "../../modules/users/users.router";
import genresRouter from "../../modules/genres/genres.router";
import producersRouter from "../../modules/producers/producers.router";
import castsRouter from "../../modules/casts/casts.router";
import contentsRouter from "../../modules/contents/contents.router";
import moviesRouter from "../../modules/movies/movies.router";
import {
  seasonsByContentRouter,
  seasonsRouter,
} from "../../modules/seasons/seasons.router";
import {
  episodesBySeasonRouter,
  episodesRouter,
} from "../../modules/episodes/episodes.router";
import packagesRouter from "../../modules/packages/packages.router";
import myListsRouter from "../../modules/my-lists/my-lists.router";
import watchHistoriesRouter from "../../modules/watch-histories/watch-histories.router";
import paymentsRouter from "../../modules/payments/payments.router";
import {
  ordersByUserRouter,
  ordersRouter,
} from "../../modules/orders/orders.router";
import {
  userPackagesByUserRouter,
  userPackagesRouter,
} from "../../modules/user-packages/user-packages.router";

const router = Router();
router.use(requestLogger);

router.use("/auth", authRouter);

router.use("/users", usersRouter);
router.use("/genres", genresRouter);
router.use("/producers", producersRouter);
router.use("/casts", castsRouter);
router.use("/contents", contentsRouter);
router.use("/contents/:content_uuid/seasons", seasonsByContentRouter);
router.use("/seasons/:season_id/episodes", episodesBySeasonRouter);
router.use("/seasons", seasonsRouter);
router.use("/episodes", episodesRouter);
router.use("/movies", moviesRouter);
router.use("/packages", packagesRouter);
router.use("/user-packages", userPackagesRouter);
router.use("/orders", ordersRouter);
router.use("/payments", paymentsRouter);
router.use("/users/:user_uuid/my-lists", myListsRouter);
router.use("/users/:user_uuid/watch-histories", watchHistoriesRouter);
router.use("/users/:user_uuid/packages", userPackagesByUserRouter);
router.use("/users/:user_uuid/orders", ordersByUserRouter);

router.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Not Found",
  });
});

router.use(globalErrorHandler);

export default router;

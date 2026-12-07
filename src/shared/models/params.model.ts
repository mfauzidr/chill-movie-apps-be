import { ParamsDictionary } from "express-serve-static-core";
import { IUserParams } from "../../modules/users/users.model";
import { ICastParams } from "../../modules/casts/casts.model";
import { IMyListParams } from "../../modules/my-lists/my-lists.model";
import { IUserPackageUserParams } from "../../modules/user-packages/user-packages.model";
import { IContentParams } from "../../modules/contents/contents.model";

export type AppParams =
    | ParamsDictionary
    | IUserParams
    | ICastParams
    | IMyListParams
    | IUserPackageUserParams
    | IContentParams;
import { Body, Controller, Get, Header, Param, Post, Req, StreamableFile, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { RequestWithPrincipal } from "../auth/auth.types";
import { CompleteMediaUploadDto, CreateMediaUploadDto, MediaService } from "./media.service";

@Controller("media")
@UseGuards(AuthGuard)
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post("uploads")
  createUpload(@Body() body: CreateMediaUploadDto, @Req() request: RequestWithPrincipal) {
    return this.mediaService.createUploadIntent(request.user.userId, body);
  }

  @Post("uploads/:uploadId/complete")
  completeUpload(
    @Param("uploadId") uploadId: string,
    @Body() body: CompleteMediaUploadDto,
    @Req() request: RequestWithPrincipal
  ) {
    return this.mediaService.completeUpload(request.user.userId, uploadId, body);
  }

  @Get(":mediaId")
  @Header("Cache-Control", "private, no-store")
  async getMedia(@Param("mediaId") mediaId: string, @Req() request: RequestWithPrincipal) {
    const result = await this.mediaService.getPrivateMedia(request.user.userId, mediaId);
    return new StreamableFile(result.stream, {
      type: result.media.mimeType,
      disposition: `inline; filename="${result.media.fileName}"`
    });
  }
}

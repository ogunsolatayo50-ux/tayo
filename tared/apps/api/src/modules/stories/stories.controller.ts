import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { RequestWithPrincipal } from "../auth/auth.types";
import { CreateStoryDto, StoriesService } from "./stories.service";

@Controller("stories")
@UseGuards(AuthGuard)
export class StoriesController {
  constructor(private readonly storiesService: StoriesService) {}

  @Post()
  create(@Body() body: CreateStoryDto, @Req() request: RequestWithPrincipal) {
    return this.storiesService.createStory(request.user.userId, body);
  }

  @Get("feed")
  feed() {
    return this.storiesService.listFeed();
  }

  @Delete(":storyId")
  delete(@Param("storyId") storyId: string, @Req() request: RequestWithPrincipal) {
    return this.storiesService.deleteStory(request.user.userId, storyId);
  }
}

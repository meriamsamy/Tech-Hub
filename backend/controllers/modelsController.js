
/**
 * PLACEHOLDER — Member 2: controller for AI Models (Hugging Face).
 *
 * Wired up in server.js (Member 2 block); fetch logic belongs in services/huggingFaceService.js.
 */

const huggingFaceService = require('../services/huggingFaceService');

async function getModels(req, res, next) {
  try {
    const {
      search,
      limit,
      sort,
      direction,
      author,
      pipeline_tag,
      cursor,
    } = req.query;

    const result = await huggingFaceService.searchModels({
      search,
      limit,
      sort,
      direction,
      author,
      pipeline_tag,
      cursor,
    });

    res.status(200).json({
      success: true,
      count: result.models.length,
      data: result.models,
      nextCursor: result.nextCursor,
    });
  } catch (error) {
    next(error);
  }
}

async function getModelById(req, res, next) {
  try {
    const { modelId } = req.query;

    if (!modelId) {
      return res.status(400).json({
        success: false,
        message: 'Model ID is required.',
      });
    }

    const model = await huggingFaceService.getModelById(modelId);

    res.status(200).json({
      success: true,
      data: model,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getModels,
  getModelById,
};

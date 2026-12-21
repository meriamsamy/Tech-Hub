const List = require("../models/List");
const User = require("../models/User");
const Review = require("../models/Review");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

async function removeListDependencies(listId) {
    const id = String(listId);
    await Promise.all([
        User.updateMany(
            {},
            { $pull: { savedItems: { itemType: "List", externalId: id } } }
        ),
        Review.deleteMany({ targetType: "List", targetId: id }),
    ]);
}


// GET all lists + filter
const getLists = asyncHandler(async (req, res) => {

    const filter = {};

    if(req.query.category){
        filter.category = req.query.category;
    }

    const lists = await List.find(filter);

    res.json({
        success:true,
        data:lists
    });
});


// GET one list
const getListById = asyncHandler(async(req,res)=>{

    const list = await List.findById(req.params.id);

    if(!list){
        throw new ApiError(404,"List not found");
    }

    res.json({
        success:true,
        data:list
    });
});


// POST create
const createList = asyncHandler(async(req,res)=>{

    const {title, description, category} = req.body;


    if(!title || !description || !category){
        throw new ApiError(400,"Missing required data");
    }


    const list = await List.create(req.body);


    res.status(201).json({
        success:true,
        data:list
    });

});


// PUT update
const updateList = asyncHandler(async(req,res)=>{

    const list = await List.findByIdAndUpdate(
        req.params.id,
        req.body,
        {
            new:true,
            runValidators:true
        }
    );


    if(!list){
        throw new ApiError(404,"List not found");
    }


    res.json({
        success:true,
        data:list
    });

});


// DELETE
const deleteList = asyncHandler(async(req,res)=>{

    const list = await List.findByIdAndDelete(req.params.id);


    if(!list){
        throw new ApiError(404,"List not found");
    }

    await removeListDependencies(list._id);

    res.json({
        success:true,
        message:"List deleted"
    });

});


module.exports = {
    getLists,
    getListById,
    createList,
    updateList,
    deleteList
};
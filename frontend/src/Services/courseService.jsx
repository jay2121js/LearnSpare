import axios from './httpClient';

const courseService = {
  discover: async (level,signal) => (await axios.get('/Public/discover',{params:{level},signal})).data,
  browse: async (params,signal) => (await axios.get('/Public/browse',{params,signal})).data,
  cards: async (ids,signal) => {
    const result=[];
    for(let i=0;i<ids.length;i+=100) {
      const {data}=await axios.get('/Public/cards',{params:{ids:ids.slice(i,i+100).join(',')},signal});
      result.push(...data);
    }
    return result;
  },
  getCourse: async (courseId, signal) => {
    const response = await axios.get(`/Public/course/${courseId}`, { signal });
    return response.data;
  },

  checkCourseOwnership: async (courseId, signal) => {
    const response = await axios.get('/Public/AuthCourseInstructor', { params: { id: courseId }, signal });
    return response.data === true;
  },

  enrollCourse: async (courseId) => {
    await axios.post(`/Student/Enroll-In/${courseId}`, {});
    return true;
  },

updateVideo: async (videoId, formData) => {
  try {
    const updatedFormData = new FormData();
    updatedFormData.append('title', formData.get('title'));
    updatedFormData.append('description', formData.get('description') || '');

    const response = await axios.put(
      `/Instructor/UpdateVideoDetails/${videoId}`,
      updatedFormData,
      {
        withCredentials: true,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );

    return response.data;
  } catch (error) {
    console.error(`Error updating video ${videoId}:`, error);
    throw new Error(error.response?.data || error.message || 'Update failed');
  }},
updateVideoFile: async (videoId, formData) => {
  try {
    // Use the input formData directly, as it already contains 'file'
    const response = await axios.put(
      `/Instructor/UpdateVideoFile/${videoId}`, // Adjust if endpoint changes
      formData,
      {
        withCredentials: true,
        // Content-Type is set automatically by axios for FormData
      }
    );

    return response.data;
  } catch (error) {
    console.error(`Error updating video file for videoId ${videoId}:`, {
      status: error.response?.status,
      message: error.response?.data?.message || error.message,
    });
    throw new Error(
      error.response?.data?.message || `Failed to update video file: ${error.message}`
    );
  }
},

  getFilteredCourses: async ({ page = 0, size = 12, category, difficulty, search }) => {
    const params = new URLSearchParams();
    params.set('page', page);
    params.set('size', size);
    if (category) params.set('category', category);
    if (difficulty) params.set('difficulty', difficulty);
    if (search) params.set('search', search);

    const response = await axios.get('/Public/FilteredCourses', { params });
    return response.data;
  },

  deleteVideo: async (videoId) => {
    try {
      await axios.delete(`/Instructor/DeleteVideoFromCourses/${videoId}`, {
        withCredentials: true
      });
    } catch (error) {
      console.error(`Error deleting video ${videoId}:`, error);
      throw new Error('Failed to delete video. Please try again.');
    }
  },

  uploadVideo: async (courseId, formData) => {
    try {
      const response = await axios.post(`/Instructor/addVideo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true,
      });
      return response.data;
    } catch (error) {
      console.error(`Error uploading video for course ${courseId}:`, error);
      throw new Error('Failed to upload video. Please try again.');
    }
  },

  createCourse: async (courseData, thumbnail) => {
    try {
      const formData = new FormData();
      formData.append('courseName', courseData.courseName);
      formData.append('draft','true');
      formData.append('category', courseData.category);
      formData.append('difficultyLevel',courseData.difficultyLevel)
      formData.append('price',courseData.price)
      formData.append('title',courseData.title)
      formData.append('file', thumbnail);
      const response = await axios.post(`/Instructor/New-Course`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true,
      });
      return response.data;
    } catch (error) {
      console.error('Error creating course:', error);
      throw new Error(
        error.response
          ? `Error ${error.response.status}: ${error.response.data || 'Request failed'}`
          : `Network Error: ${error.message}`
      );
    }
  },

  getAllCourses: async (signal) => {
    const response = await axios.get('/Public/all/Course', { signal });
    return response.data;
  },

  getEnrolledCourseIds: async (signal) => {
    const response = await axios.get('/Public/enrolled-ids', { signal });
    return response.data;
  },

  getOwnedCourseIds: async (signal) => {
    const response = await axios.get('/Public/owned-ids', { signal });
    return response.data;
  },

  getEnrolledCourses: async () => {
    const response = await axios.get('/Student/My-Courses');
    return response.data;
  },

  isCourseEnrolled: async (courseId, signal) => {
    const response = await axios.get(`/Public/is-enrolled/${courseId}`, { signal });
    return response.data === true;
  },

  updateCourse: async (id, payload) => {
    try {
      const response = await axios.put(`/Courses/updateCourse/${id}`, payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true,
      });
      return response.data;
    } catch (error) {
      console.error(`Error updating course ${id}:`, error);
      throw new Error('Failed to update course. Please try again.');
    }
  },
updateCourseThumbnail: async (id, thumbnail) => {
    try {
      const response = await axios.put(`/Courses/updateCourseThumbnail/${id}`, thumbnail, {
        headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true,
      });
      return response.data;
    } catch (error) {
      console.error(`Error updating course ${id}:`, error);
      throw new Error('Failed to update course. Please try again.');
    }
  },
  deleteCourse: async (id) => {
    try {
      const response = await axios.delete(`/Courses/delete/${id}`, {
        withCredentials: true,
      });
      return response.data;
    } catch (error) {
      console.error(`Error deleting course ${id}:`, error);
      throw new Error('Failed to delete course. Please try again.');
    }
  },



  updateProfile: async(payload)=>{
  try {
      const response = await axios.put(`/User/profileupdate`, payload,{
       headers: { 'Content-Type': 'multipart/form-data' },

        withCredentials: true,
      });
      return response.data;
    } catch {
      throw new Error('Failed to Update Profile Details. Please try again.');
    }
  },

  getProfileData: async()=>{
  try {
      const response = await axios.get(`/User/userdata`,{
        withCredentials: true,
      });
      return response.data;
    } catch {
      throw new Error('Failed to Load Profile. Please try again.');
    }
  },
   updatePassword: async(payload)=>{
  try {
      const response = await axios.put(`/User/password`, payload,{
       headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true,
      });
      return response.data;
    } catch {
      throw new Error('Failed to Update Password. Please try again.');
    }
  },
  myOwnedCourses: async()=>{
  try {
      const response = await axios.get(`/Instructor/My-Courses`,{
        withCredentials: true,
      });
      return response.data;
    } catch {
      throw new Error('Failed to load your courses. Please try again.');
    }
  },
};

export default courseService;

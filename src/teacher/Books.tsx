import TeacherContainer from "./TeacherContainer";
import BookTree from "./components/BookTree";

const Books = () => {
  return (
    <TeacherContainer>
      <div
        style={{
          overflow: "auto",
          paddingRight: "10px",
          paddingTop: "8px",
          paddingBottom: "64px", // keep the last book clear of the add button
        }}
      >
        <BookTree />
      </div>
    </TeacherContainer>
  );
};

export default Books;

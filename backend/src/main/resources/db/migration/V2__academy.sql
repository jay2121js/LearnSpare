alter table courses add column publication varchar(16) not null default 'PUBLISHED';
create index course_visibility on courses(publication,courseId);

create table assessments (
  course_id bigint primary key, revision int not null, pass_mark int not null,
  questions text not null, updated_ms bigint not null,
  foreign key(course_id) references courses(courseId) on delete cascade
);
create table attempts (
  id bigint auto_increment primary key, course_id bigint not null, user_id bigint not null,
  revision int not null, score int not null, passed boolean not null, submitted_ms bigint not null,
  foreign key(course_id) references courses(courseId) on delete cascade,
  foreign key(user_id) references users(id) on delete cascade
);
create index attempts_course on attempts(course_id,revision,user_id,score);
create table certificates (
  code varchar(36) primary key, course_id bigint not null, user_id bigint not null,
  learner varchar(255) not null, course_title varchar(255) not null,
  revision int not null, score int, issued_ms bigint not null,
  unique(course_id,user_id,revision),
  foreign key(course_id) references courses(courseId) on delete cascade,
  foreign key(user_id) references users(id) on delete cascade
);
create table course_reviews (
  course_id bigint not null, user_id bigint not null, stars int not null,
  feedback varchar(800) not null, updated_ms bigint not null,
  primary key(course_id,user_id),
  foreign key(course_id) references courses(courseId) on delete cascade,
  foreign key(user_id) references users(id) on delete cascade
);
create table lesson_files (
  video_id bigint primary key, label varchar(160) not null, content mediumblob not null,
  foreign key(video_id) references videos(id) on delete cascade
);
alter table users add column sessionVersion integer not null default 0;
create unique index account_email on users(email);
create index review_history on course_reviews(course_id,updated_ms);

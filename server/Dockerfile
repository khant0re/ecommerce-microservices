FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
COPY src src
RUN mvn -B package
FROM eclipse-temurin:21-jre
COPY --from=build /build/target/store-1.0.0.jar /store.jar
USER 10001
ENTRYPOINT ["java","-jar","/store.jar"]

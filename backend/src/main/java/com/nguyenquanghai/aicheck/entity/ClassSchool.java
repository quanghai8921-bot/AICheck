package com.nguyenquanghai.aicheck.entity;

import java.util.UUID;
import java.util.List;
import java.util.ArrayList;
import java.util.Set;
import java.util.HashSet;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "ClassSchool")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClassSchool {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    @Column(name = "classId", nullable = false)
    private UUID classId;

    @Column(name = "classCode", nullable = false, length = 10)
    private String classCode;

    @OneToMany(mappedBy = "classSchool", fetch = FetchType.LAZY)
    @Builder.Default
    private List<Student> students = new ArrayList<>();

    @ManyToMany(mappedBy = "classSchools", fetch = FetchType.LAZY)
    @Builder.Default
    private Set<Teacher> teachers = new HashSet<>();
}
